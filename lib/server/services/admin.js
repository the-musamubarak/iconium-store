import 'server-only'
import { and, desc, eq, sql } from 'drizzle-orm'
import { db, schema } from '../db'
import { audit } from '../audit'
import { hashPassword, revokeAllSessions, validatePasswordStrength } from '../auth'
import { badRequest, conflict, forbidden, notFound } from '../errors'
import { ALL_PERMISSIONS } from '@/lib/permissions'

const { users, roles, rolePermissions, userPermissionOverrides, customers, coupons, deliveryZones, reviews, notifications, notificationReads } = schema

// ------------------------------------------------------------------ staff

export async function listStaff() {
    const r = await db.execute(sql`select u.id, u.name, u.email, u.phone, u.job_title, u.status, u.last_login_at, u.created_at, u.must_change_password,
        r.key as role_key, r.name as role_name, r.id as role_id,
        (select count(*)::int from user_permission_overrides o where o.user_id = u.id) as override_count
        from users u join roles r on r.id = u.role_id order by u.status, u.name`)
    return r.rows
}
export async function listRoles() {
    const rs = await db.select().from(roles).orderBy(roles.name)
    const rp = await db.select().from(rolePermissions)
    return rs.map((r) => ({ ...r, permissions: rp.filter((p) => p.roleId === r.id).map((p) => p.permission) }))
}
export async function getStaff(id) {
    const u = (await db.execute(sql`select u.id, u.name, u.email, u.phone, u.job_title, u.status, u.last_login_at, u.created_at, u.role_id, u.must_change_password,
        r.key as role_key, r.name as role_name from users u join roles r on r.id = u.role_id where u.id = ${id}`)).rows[0]
    if (!u) throw notFound('Staff member')
    const [overrides, logins, activity] = await Promise.all([
        db.select().from(userPermissionOverrides).where(eq(userPermissionOverrides.userId, id)),
        db.execute(sql`select success, reason, ip, user_agent, created_at from login_events where user_id = ${id} or email = ${u.email} order by created_at desc limit 30`),
        db.execute(sql`select action, entity_type, entity_id, data, created_at from audit_logs where actor_id = ${id} order by created_at desc limit 50`),
    ])
    return { ...u, overrides, logins: logins.rows, activity: activity.rows }
}

async function ownerCount(tx, excludeUserId) {
    const r = await tx.execute(sql`select count(*)::int as n from users u join roles r on r.id = u.role_id where r.key = 'OWNER' and u.status = 'ACTIVE' ${excludeUserId ? sql`and u.id <> ${excludeUserId}` : sql``}`)
    return r.rows[0].n
}

export async function createStaff(input, actor) {
    const pwErr = validatePasswordStrength(input.password)
    if (pwErr) throw badRequest(pwErr)
    const role = (await db.select().from(roles).where(eq(roles.id, input.roleId)))[0]
    if (!role) throw badRequest('Select a role')
    if (role.key === 'OWNER' && actor.roleKey !== 'OWNER') throw forbidden('Only an owner can create another owner')
    const r = await db.insert(users).values({
        name: input.name, email: input.email, phone: input.phone, jobTitle: input.jobTitle, roleId: role.id,
        passwordHash: await hashPassword(input.password), mustChangePassword: true, createdById: actor.id,
    }).returning({ id: users.id })
    await audit({ actor, action: 'staff.create', entityType: 'user', entityId: r[0].id, data: { email: input.email, role: role.key } })
    return r[0]
}

export async function updateStaff(id, input, actor) {
    return db.transaction(async (tx) => {
        const u = (await tx.select({ u: users, roleKey: roles.key }).from(users).innerJoin(roles, eq(roles.id, users.roleId)).where(eq(users.id, id)).for('update', { of: users }))[0]
        if (!u) throw notFound('Staff member')
        const changes = {}
        if (input.roleId && input.roleId !== u.u.roleId) {
            if (id === actor.id) throw badRequest("You can't change your own role")
            const role = (await tx.select().from(roles).where(eq(roles.id, input.roleId)))[0]
            if (!role) throw badRequest('Unknown role')
            if ((role.key === 'OWNER' || u.roleKey === 'OWNER') && actor.roleKey !== 'OWNER') throw forbidden('Only an owner can grant or remove owner access')
            if (u.roleKey === 'OWNER' && role.key !== 'OWNER' && (await ownerCount(tx, id)) === 0) throw conflict('There must always be at least one active owner')
            changes.roleId = role.id
        }
        if (input.status && input.status !== u.u.status) {
            if (id === actor.id) throw badRequest("You can't suspend or deactivate yourself")
            if (u.roleKey === 'OWNER' && input.status !== 'ACTIVE' && (await ownerCount(tx, id)) === 0) throw conflict('There must always be at least one active owner')
            if (u.roleKey === 'OWNER' && actor.roleKey !== 'OWNER') throw forbidden('Only an owner can change another owner')
            changes.status = input.status
        }
        for (const k of ['name', 'phone', 'jobTitle']) if (input[k] !== undefined) changes[k] = input[k]
        if (Object.keys(changes).length) await tx.update(users).set({ ...changes, updatedAt: new Date() }).where(eq(users.id, id))
        if (input.overrides) {
            if (u.roleKey === 'OWNER') throw badRequest('Owners always have full access')
            await tx.delete(userPermissionOverrides).where(eq(userPermissionOverrides.userId, id))
            const valid = input.overrides.filter((o) => ALL_PERMISSIONS.includes(o.permission) && ['GRANT', 'DENY'].includes(o.effect))
            if (valid.some((o) => o.effect === 'GRANT' && ['staff.manage', 'settings.manage'].includes(o.permission)) && actor.roleKey !== 'OWNER') throw forbidden('Only an owner can grant staff or settings management')
            if (valid.length) await tx.insert(userPermissionOverrides).values(valid.map((o) => ({ userId: id, ...o })))
        }
        if (changes.status && changes.status !== 'ACTIVE') await revokeAllSessions(id)
        if (changes.roleId) await revokeAllSessions(id)
        await audit({ actor, action: 'staff.update', entityType: 'user', entityId: id, data: { ...changes, overrides: input.overrides?.length } }, tx)
        return { ok: true }
    })
}

export async function resetStaffPassword(id, password, actor) {
    const pwErr = validatePasswordStrength(password)
    if (pwErr) throw badRequest(pwErr)
    const u = (await db.select({ u: users, roleKey: roles.key }).from(users).innerJoin(roles, eq(roles.id, users.roleId)).where(eq(users.id, id)))[0]
    if (!u) throw notFound('Staff member')
    if (u.roleKey === 'OWNER' && actor.roleKey !== 'OWNER') throw forbidden('Only an owner can reset an owner password')
    await db.update(users).set({ passwordHash: await hashPassword(password), mustChangePassword: id !== actor.id, updatedAt: new Date() }).where(eq(users.id, id))
    await revokeAllSessions(id)
    await audit({ actor, action: 'staff.password_reset', entityType: 'user', entityId: id })
    return { ok: true }
}

export async function updateRolePermissions(roleId, permissions, actor) {
    const role = (await db.select().from(roles).where(eq(roles.id, roleId)))[0]
    if (!role) throw notFound('Role')
    if (role.key === 'OWNER') throw badRequest('The owner role always has every permission')
    const valid = [...new Set(permissions.filter((p) => ALL_PERMISSIONS.includes(p)))]
    await db.transaction(async (tx) => {
        await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId))
        if (valid.length) await tx.insert(rolePermissions).values(valid.map((permission) => ({ roleId, permission })))
        await audit({ actor, action: 'role.permissions', entityType: 'role', entityId: roleId, data: { key: role.key, permissions: valid } }, tx)
    })
    return { ok: true }
}

// ------------------------------------------------------------------ customers

export async function listCustomers({ q, page = 1, perPage = 30, sort = 'recent' }) {
    const where = [sql`c.phone <> '00000000000'`]
    if (q) { const like = `%${q.trim()}%`; where.push(sql`(c.name ilike ${like} or c.phone ilike ${like} or c.email ilike ${like})`) }
    const w = sql.join(where, sql` and `)
    const order = sort === 'spend' ? sql`lifetime_kobo desc` : sort === 'orders' ? sql`order_count desc` : sql`last_order_at desc nulls last`
    const [rows, count] = await Promise.all([
        db.execute(sql`select c.*, s.order_count, s.lifetime_kobo, s.last_order_at from customers c
            left join lateral (select count(*)::int as order_count,
                coalesce(sum(o.total_kobo) filter (where o.payment_status in ('PAID','PARTIALLY_REFUNDED')),0) - coalesce((select sum(r.amount_kobo) from refunds r join orders o2 on o2.id = r.order_id where o2.customer_id = c.id),0) as lifetime_kobo,
                max(o.placed_at) as last_order_at from orders o where o.customer_id = c.id) s on true
            where ${w} order by ${order} limit ${perPage} offset ${(page - 1) * perPage}`),
        db.execute(sql`select count(*)::int as n from customers c where ${w}`),
    ])
    return { items: rows.rows, total: count.rows[0].n, page, perPage, pages: Math.max(1, Math.ceil(count.rows[0].n / perPage)) }
}
export async function getCustomer(id) {
    const c = (await db.select().from(customers).where(eq(customers.id, id)))[0]
    if (!c) throw notFound('Customer')
    const [ordersR, devices] = await Promise.all([
        db.execute(sql`select id, number, status, payment_status, total_kobo, placed_at, channel from orders where customer_id = ${id} order by placed_at desc`),
        db.execute(sql`select s.imei1, s.serial_number, s.sold_at, p.name as product_name, v.name as variant_name, o.number
            from serial_units s join product_variants v on v.id = s.variant_id join products p on p.id = v.product_id left join orders o on o.id = s.order_id
            where s.customer_id = ${id} order by s.sold_at desc`),
    ])
    const paid = ordersR.rows.filter((o) => ['PAID', 'PARTIALLY_REFUNDED'].includes(o.payment_status))
    return { ...c, orders: ordersR.rows, devices: devices.rows, lifetimeKobo: paid.reduce((s, o) => s + Number(o.total_kobo), 0), orderCount: ordersR.rows.length }
}
export async function updateCustomer(id, input, actor) {
    const r = await db.update(customers).set({ ...input, updatedAt: new Date() }).where(eq(customers.id, id)).returning()
    if (!r[0]) throw notFound('Customer')
    await audit({ actor, action: 'customer.update', entityType: 'customer', entityId: id })
    return r[0]
}

// ------------------------------------------------------------------ coupons, delivery zones, reviews

export const listCoupons = () => db.select().from(coupons).orderBy(desc(coupons.createdAt))
export async function saveCoupon(input, actor, id) {
    const values = { ...input, code: input.code.toUpperCase() }
    if (values.type === 'PERCENT' && (values.value < 1 || values.value > 100)) throw badRequest('Percentage must be between 1 and 100')
    const r = id ? await db.update(coupons).set(values).where(eq(coupons.id, id)).returning() : await db.insert(coupons).values(values).returning()
    if (!r[0]) throw notFound('Coupon')
    await audit({ actor, action: id ? 'coupon.update' : 'coupon.create', entityType: 'coupon', entityId: r[0].id, data: { code: values.code } })
    return r[0]
}
export async function setCouponActive(id, isActive, actor) {
    const r = await db.update(coupons).set({ isActive }).where(eq(coupons.id, id)).returning()
    if (!r[0]) throw notFound('Coupon')
    await audit({ actor, action: isActive ? 'coupon.activate' : 'coupon.deactivate', entityType: 'coupon', entityId: id, data: { code: r[0].code } })
    return r[0]
}
export async function getPublicCoupon() {
    const r = await db.execute(sql`select code, description, type, value from coupons where is_public and is_active
        and (starts_at is null or starts_at <= now()) and (expires_at is null or expires_at > now()) and (usage_limit is null or used_count < usage_limit)
        order by created_at desc limit 1`)
    return r.rows[0] || null
}

export const listZones = () => db.select().from(deliveryZones).orderBy(deliveryZones.sortOrder, deliveryZones.name)
export async function saveZone(input, actor, id) {
    const r = id ? await db.update(deliveryZones).set(input).where(eq(deliveryZones.id, id)).returning() : await db.insert(deliveryZones).values(input).returning()
    if (!r[0]) throw notFound('Delivery zone')
    await audit({ actor, action: 'delivery_zone.save', entityType: 'delivery_zone', entityId: r[0].id, data: { name: input.name, feeKobo: input.feeKobo } })
    return r[0]
}
export async function getPublicZones() {
    return db.select({ id: deliveryZones.id, name: deliveryZones.name, states: deliveryZones.states, feeKobo: deliveryZones.feeKobo,
        freeThresholdKobo: deliveryZones.freeThresholdKobo, etaMinDays: deliveryZones.etaMinDays, etaMaxDays: deliveryZones.etaMaxDays })
        .from(deliveryZones).where(eq(deliveryZones.isActive, true)).orderBy(deliveryZones.sortOrder)
}

export async function listReviews({ status }) {
    const r = await db.execute(sql`select r.*, p.name as product_name, p.slug, o.number as order_number from reviews r join products p on p.id = r.product_id
        left join orders o on o.id = r.order_id ${status ? sql`where r.status = ${status}` : sql``} order by r.created_at desc limit 200`)
    return r.rows
}
export async function moderateReview(id, status, actor) {
    const r = await db.update(reviews).set({ status }).where(eq(reviews.id, id)).returning()
    if (!r[0]) throw notFound('Review')
    await audit({ actor, action: `review.${status.toLowerCase()}`, entityType: 'review', entityId: id })
    return r[0]
}

// ------------------------------------------------------------------ notifications & audit

export async function listNotifications(user, { limit = 30 } = {}) {
    const r = await db.execute(sql`select n.*, (nr.user_id is not null) as is_read from notifications n
        left join notification_reads nr on nr.notification_id = n.id and nr.user_id = ${user.id}
        where (n.user_id = ${user.id} or (n.user_id is null and (n.permission is null or n.permission in ${sql`(${sql.join((user.permissions.length ? user.permissions : ['-']).map((p) => sql`${p}`), sql`, `)})`})))
          and n.created_at > now() - interval '30 days'
        order by n.created_at desc limit ${limit}`)
    return { items: r.rows, unread: r.rows.filter((n) => !n.is_read).length }
}
export async function markNotificationsRead(user, ids) {
    if (!ids?.length) return
    await db.insert(notificationReads).values(ids.map((notificationId) => ({ notificationId, userId: user.id }))).onConflictDoNothing()
}

export async function listAudit({ q, entityType, actorId, page = 1, perPage = 50 }) {
    const where = [sql`true`]
    if (q) { const like = `%${q}%`; where.push(sql`(a.action ilike ${like} or a.entity_id ilike ${like} or a.data::text ilike ${like})`) }
    if (entityType) where.push(sql`a.entity_type = ${entityType}`)
    if (actorId) where.push(sql`a.actor_id = ${actorId}`)
    const w = sql.join(where, sql` and `)
    const r = await db.execute(sql`select a.*, coalesce(u.name, a.actor_name, 'system') as actor from audit_logs a left join users u on u.id = a.actor_id
        where ${w} order by a.created_at desc limit ${perPage} offset ${(page - 1) * perPage}`)
    const c = await db.execute(sql`select count(*)::int as n from audit_logs a where ${w}`)
    return { items: r.rows, total: c.rows[0].n, page, perPage, pages: Math.max(1, Math.ceil(c.rows[0].n / perPage)) }
}
export { and }
