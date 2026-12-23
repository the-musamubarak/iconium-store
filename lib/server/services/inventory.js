import 'server-only'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { db, schema } from '../db'
import { audit } from '../audit'
import { notifyStaff } from '../notify'
import { badRequest, conflict, notFound } from '../errors'
import { isValidImei } from '@/lib/ng'

const { productVariants: pv, stockMovements, serialUnits } = schema

async function lockVariant(tx, variantId) {
    const v = (await tx.select().from(pv).where(eq(pv.id, variantId)).for('update'))[0]
    if (!v) throw notFound('Product variant')
    return v
}

/**
 * Receive stock into a variant (opening stock, supplier delivery, purchase order receipt).
 * - Quantity items: qty + unit cost.
 * - Serialized items (phones): one entry per unit with IMEI1 (+ optional IMEI2 / serial). qty = units.length.
 * Updates weighted-average cost. Must be called inside a transaction (tx).
 */
export async function receiveStockTx(tx, { variantId, quantity, unitCostKobo, units = [], type = 'RECEIPT', reason, refType, refId, purchaseOrderId }, actor) {
    const v = await lockVariant(tx, variantId)
    let qty = Number(quantity)
    if (v.tracking === 'SERIALIZED') {
        if (!units.length) throw badRequest(`${v.sku}: enter the IMEI/serial number for every unit received`)
        qty = units.length
        const seen = new Set()
        for (const u of units) {
            const imei1 = u.imei1?.trim() || null, imei2 = u.imei2?.trim() || null, serial = u.serialNumber?.trim() || null
            if (!imei1 && !serial) throw badRequest(`${v.sku}: each unit needs an IMEI or serial number`)
            for (const im of [imei1, imei2]) {
                if (!im) continue
                if (!isValidImei(im)) throw badRequest(`Invalid IMEI ${im} (15 digits with a valid check digit)`)
                if (seen.has(im)) throw badRequest(`IMEI ${im} is entered twice`)
                seen.add(im)
            }
            if (serial) { if (seen.has('S:' + serial)) throw badRequest(`Serial ${serial} is entered twice`); seen.add('S:' + serial) }
        }
        const imeis = [...seen].filter((s) => !s.startsWith('S:'))
        if (imeis.length) {
            const dupes = await tx.select({ imei1: serialUnits.imei1, imei2: serialUnits.imei2 }).from(serialUnits)
                .where(sql`${serialUnits.imei1} in ${sql`(${sql.join(imeis.map((i) => sql`${i}`), sql`, `)})`} or ${serialUnits.imei2} in ${sql`(${sql.join(imeis.map((i) => sql`${i}`), sql`, `)})`}`)
            if (dupes.length) throw conflict(`IMEI already registered: ${dupes.map((d) => d.imei1 || d.imei2).join(', ')}`)
        }
    } else if (units.length) {
        throw badRequest(`${v.sku} is tracked by quantity, not IMEI`)
    }
    if (!Number.isInteger(qty) || qty <= 0) throw badRequest('Quantity must be at least 1')
    const cost = Number(unitCostKobo)
    if (!Number.isFinite(cost) || cost < 0) throw badRequest('Unit cost must be zero or more')

    const newOnHand = v.onHand + qty
    const newAvg = newOnHand > 0 ? Math.round((v.onHand * v.costKobo + qty * cost) / newOnHand) : cost
    await tx.update(pv).set({ onHand: newOnHand, costKobo: newAvg, updatedAt: new Date() }).where(eq(pv.id, v.id))

    if (v.tracking === 'SERIALIZED') {
        const created = await tx.insert(serialUnits).values(units.map((u) => ({
            variantId: v.id, imei1: u.imei1?.trim() || null, imei2: u.imei2?.trim() || null, serialNumber: u.serialNumber?.trim() || null,
            costKobo: u.costKobo ?? cost, purchaseOrderId: purchaseOrderId || null, notes: u.notes || null, createdById: actor?.id,
        }))).returning({ id: serialUnits.id })
        await tx.insert(stockMovements).values(created.map((c) => ({
            variantId: v.id, type, quantity: 1, unitCostKobo: cost, reason, refType, refId, serialUnitId: c.id, createdById: actor?.id,
        })))
    } else {
        await tx.insert(stockMovements).values({ variantId: v.id, type, quantity: qty, unitCostKobo: cost, reason, refType, refId, createdById: actor?.id })
    }
    await audit({ actor, action: 'inventory.receive', entityType: 'variant', entityId: v.id, data: { sku: v.sku, qty, unitCostKobo: cost, type, refType, refId } }, tx)
    return { variantId: v.id, sku: v.sku, quantity: qty, onHand: newOnHand, costKobo: newAvg }
}

export async function receiveStock(input, actor) {
    return db.transaction((tx) => receiveStockTx(tx, input, actor))
}

/** Quantity adjustment (count corrections) for quantity-tracked variants. delta may be negative. */
export async function adjustStock({ variantId, delta, reason, toDamaged = false }, actor) {
    if (!Number.isInteger(delta) || delta === 0) throw badRequest('Adjustment must be a non-zero whole number')
    if (!reason) throw badRequest('Give a reason for the adjustment')
    return db.transaction(async (tx) => {
        const v = await lockVariant(tx, variantId)
        if (v.tracking === 'SERIALIZED') throw badRequest('Phones are adjusted per IMEI: receive new units or mark a unit as damaged')
        const newOnHand = v.onHand + delta
        if (newOnHand < v.reserved) throw conflict(`Cannot reduce below reserved stock (${v.reserved} reserved for open orders)`)
        if (toDamaged && delta > 0) throw badRequest('Damaged stock must be a reduction')
        await tx.update(pv).set({ onHand: newOnHand, damaged: toDamaged ? v.damaged - delta : v.damaged, updatedAt: new Date() }).where(eq(pv.id, v.id))
        await tx.insert(stockMovements).values({
            variantId: v.id, type: toDamaged ? 'DAMAGE' : delta > 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT', quantity: delta,
            unitCostKobo: v.costKobo, reason, refType: 'adjustment', createdById: actor?.id,
        })
        await audit({ actor, action: toDamaged ? 'inventory.damage' : 'inventory.adjust', entityType: 'variant', entityId: v.id, data: { sku: v.sku, delta, reason } }, tx)
        await checkLowStock(tx, v.id)
        return { onHand: newOnHand }
    })
}

/** Change status of an individual IMEI unit that is in stock (AVAILABLE <-> DAMAGED). */
export async function setSerialStatus(serialId, status, reason, actor) {
    if (!['AVAILABLE', 'DAMAGED'].includes(status)) throw badRequest('Only AVAILABLE or DAMAGED can be set manually')
    return db.transaction(async (tx) => {
        const u = (await tx.select().from(serialUnits).where(eq(serialUnits.id, serialId)).for('update'))[0]
        if (!u) throw notFound('IMEI record')
        if (u.status === status) return u
        if (!['AVAILABLE', 'DAMAGED', 'RETURNED'].includes(u.status)) throw conflict(`This unit is ${u.status.toLowerCase()} and can't be changed here`)
        const v = await lockVariant(tx, u.variantId)
        if (status === 'DAMAGED' && u.status === 'AVAILABLE') {
            if (v.onHand - 1 < v.reserved) throw conflict('This unit is needed for a reserved order')
            await tx.update(pv).set({ onHand: v.onHand - 1, damaged: v.damaged + 1 }).where(eq(pv.id, v.id))
            await tx.insert(stockMovements).values({ variantId: v.id, type: 'DAMAGE', quantity: -1, unitCostKobo: u.costKobo, reason, serialUnitId: u.id, createdById: actor?.id })
        } else if (status === 'AVAILABLE' && (u.status === 'DAMAGED' || u.status === 'RETURNED')) {
            const fromDamaged = u.status === 'DAMAGED'
            await tx.update(pv).set({ onHand: v.onHand + 1, damaged: fromDamaged ? Math.max(v.damaged - 1, 0) : v.damaged }).where(eq(pv.id, v.id))
            await tx.insert(stockMovements).values({ variantId: v.id, type: 'ADJUSTMENT_IN', quantity: 1, unitCostKobo: u.costKobo, reason: reason || 'Back to sellable stock', serialUnitId: u.id, createdById: actor?.id })
        }
        const r = await tx.update(serialUnits).set({ status, notes: reason ? `${u.notes ? u.notes + '\n' : ''}${new Date().toISOString().slice(0, 10)}: ${reason}` : u.notes, updatedAt: new Date() })
            .where(eq(serialUnits.id, u.id)).returning()
        await audit({ actor, action: 'imei.status', entityType: 'serial_unit', entityId: u.id, data: { imei: u.imei1 || u.serialNumber, from: u.status, to: status, reason } }, tx)
        return r[0]
    })
}

/** Raise a low-stock notification when available quantity falls to/below the threshold. */
export async function checkLowStock(tx, variantId) {
    const v = (await tx.execute(sql`select v.sku, v.on_hand - v.reserved as available, v.low_stock_threshold, p.name
        from product_variants v join products p on p.id = v.product_id where v.id = ${variantId}`)).rows[0]
    if (v && v.available <= v.low_stock_threshold) {
        const recent = await tx.execute(sql`select 1 from notifications where type = 'LOW_STOCK' and body like ${'%' + v.sku + '%'} and created_at > now() - interval '24 hours' limit 1`)
        if (!recent.rows.length) {
            await notifyStaff({ type: 'LOW_STOCK', permission: 'inventory.view', title: v.available <= 0 ? 'Out of stock' : 'Low stock',
                body: `${v.name} (${v.sku}) — ${Math.max(v.available, 0)} available`, link: `/admin/inventory?q=${encodeURIComponent(v.sku)}` }, tx)
        }
    }
}

// ------------------------------------------------------------------ queries

export async function listInventory({ q, filter, page = 1, perPage = 50 }) {
    const where = [sql`p.status <> 'ARCHIVED'`, sql`v.is_active`]
    if (q) { const like = `%${q.trim()}%`; where.push(sql`(p.name ilike ${like} or v.sku ilike ${like} or v.name ilike ${like})`) }
    if (filter === 'low') where.push(sql`v.on_hand - v.reserved <= v.low_stock_threshold and v.on_hand - v.reserved > 0`)
    if (filter === 'out') where.push(sql`v.on_hand - v.reserved <= 0`)
    if (filter === 'reserved') where.push(sql`v.reserved > 0`)
    if (filter === 'damaged') where.push(sql`v.damaged > 0`)
    const w = sql.join(where, sql` and `)
    const [rows, totals] = await Promise.all([
        db.execute(sql`select v.id, v.sku, v.name as variant_name, v.tracking, v.on_hand, v.reserved, v.damaged, v.low_stock_threshold,
                v.cost_kobo, v.price_kobo, greatest(v.on_hand - v.reserved, 0)::int as available, p.id as product_id, p.name as product_name,
                (select url from product_images pi where pi.product_id = p.id order by sort_order limit 1) as image
            from product_variants v join products p on p.id = v.product_id where ${w}
            order by (v.on_hand - v.reserved) <= v.low_stock_threshold desc, p.name, v.sort_order limit ${perPage} offset ${(page - 1) * perPage}`),
        db.execute(sql`select count(*)::int as n, coalesce(sum(v.on_hand),0)::int as units, coalesce(sum(v.on_hand * v.cost_kobo),0) as cost_value,
                coalesce(sum(v.on_hand * v.price_kobo),0) as retail_value
            from product_variants v join products p on p.id = v.product_id where ${w}`),
    ])
    const t = totals.rows[0]
    return { items: rows.rows, total: t.n, units: t.units, costValueKobo: Number(t.cost_value), retailValueKobo: Number(t.retail_value), page, perPage, pages: Math.max(1, Math.ceil(t.n / perPage)) }
}

export async function listMovements({ variantId, type, page = 1, perPage = 50 }) {
    const where = [sql`true`]
    if (variantId) where.push(sql`m.variant_id = ${variantId}`)
    if (type) where.push(sql`m.type = ${type}`)
    const w = sql.join(where, sql` and `)
    const r = await db.execute(sql`select m.*, v.sku, p.name as product_name, u.name as user_name, s.imei1, s.serial_number,
            o.number as order_number, po.number as po_number
        from stock_movements m join product_variants v on v.id = m.variant_id join products p on p.id = v.product_id
        left join users u on u.id = m.created_by_id left join serial_units s on s.id = m.serial_unit_id
        left join orders o on m.ref_type = 'order' and o.id = m.ref_id
        left join purchase_orders po on m.ref_type = 'purchase_order' and po.id = m.ref_id
        where ${w} order by m.created_at desc limit ${perPage} offset ${(page - 1) * perPage}`)
    const c = await db.execute(sql`select count(*)::int as n from stock_movements m where ${w}`)
    return { items: r.rows, total: c.rows[0].n, page, perPage, pages: Math.max(1, Math.ceil(c.rows[0].n / perPage)) }
}

export async function listSerials({ q, status, variantId, page = 1, perPage = 50 }) {
    const where = [sql`true`]
    if (q) { const like = `%${q.trim()}%`; where.push(sql`(s.imei1 ilike ${like} or s.imei2 ilike ${like} or s.serial_number ilike ${like} or p.name ilike ${like} or o.number ilike ${like} or c.phone ilike ${like})`) }
    if (status) where.push(sql`s.status = ${status}`)
    if (variantId) where.push(sql`s.variant_id = ${variantId}`)
    const w = sql.join(where, sql` and `)
    const r = await db.execute(sql`select s.*, v.sku, v.name as variant_name, p.name as product_name, o.number as order_number, o.id as order_id_ref,
            c.name as customer_name, c.phone as customer_phone, po.number as po_number
        from serial_units s join product_variants v on v.id = s.variant_id join products p on p.id = v.product_id
        left join orders o on o.id = s.order_id left join customers c on c.id = s.customer_id
        left join purchase_orders po on po.id = s.purchase_order_id
        where ${w} order by s.updated_at desc limit ${perPage} offset ${(page - 1) * perPage}`)
    const c = await db.execute(sql`select count(*)::int as n from serial_units s join product_variants v on v.id = s.variant_id join products p on p.id = v.product_id
        left join orders o on o.id = s.order_id left join customers c on c.id = s.customer_id where ${w}`)
    return { items: r.rows, total: c.rows[0].n, page, perPage, pages: Math.max(1, Math.ceil(c.rows[0].n / perPage)) }
}

export async function availableSerials(variantIds) {
    if (!variantIds.length) return []
    return db.select({ id: serialUnits.id, variantId: serialUnits.variantId, imei1: serialUnits.imei1, imei2: serialUnits.imei2, serialNumber: serialUnits.serialNumber })
        .from(serialUnits).where(and(inArray(serialUnits.variantId, variantIds), eq(serialUnits.status, 'AVAILABLE'))).orderBy(serialUnits.createdAt)
}
