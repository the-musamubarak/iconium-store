import 'server-only'
import { and, asc, eq, sql } from 'drizzle-orm'
import { db, schema } from '../db'
import { audit } from '../audit'
import { nextNumber } from '../counters'
import { receiveStockTx } from './inventory'
import { badRequest, conflict, notFound } from '../errors'

const { suppliers, purchaseOrders: po, purchaseOrderItems: poi, supplierPayments, productVariants: pv } = schema

// Supplier balance = value of goods received on non-cancelled POs (+ their shipping/other costs once any goods arrive) − payments.
const BALANCE_SQL = (supplierIdSql) => sql`
    (select coalesce(sum(i.quantity_received * i.unit_cost_kobo), 0) from purchase_order_items i join purchase_orders p on p.id = i.purchase_order_id
        where p.supplier_id = ${supplierIdSql} and p.status <> 'CANCELLED')
  + (select coalesce(sum(p.shipping_kobo + p.other_costs_kobo), 0) from purchase_orders p where p.supplier_id = ${supplierIdSql} and p.status in ('PARTIALLY_RECEIVED','RECEIVED'))
  - (select coalesce(sum(amount_kobo), 0) from supplier_payments sp where sp.supplier_id = ${supplierIdSql})`

export async function listSuppliers({ q, includeInactive } = {}) {
    const where = [sql`true`]
    if (q) { const like = `%${q.trim()}%`; where.push(sql`(s.name ilike ${like} or s.phone ilike ${like} or s.contact_name ilike ${like})`) }
    if (!includeInactive) where.push(sql`s.is_active`)
    const r = await db.execute(sql`select s.*, ${BALANCE_SQL(sql`s.id`)} as balance_kobo,
        (select count(*)::int from purchase_orders p where p.supplier_id = s.id) as po_count
        from suppliers s where ${sql.join(where, sql` and `)} order by s.name`)
    return r.rows
}

export async function getSupplier(id) {
    const s = (await db.select().from(suppliers).where(eq(suppliers.id, id)))[0]
    if (!s) throw notFound('Supplier')
    const [bal, orders, pays] = await Promise.all([
        db.execute(sql`select ${BALANCE_SQL(sql`${id}::uuid`)} as balance`),
        db.execute(sql`select p.*, (select coalesce(sum(quantity_ordered * unit_cost_kobo),0) from purchase_order_items i where i.purchase_order_id = p.id) + p.shipping_kobo + p.other_costs_kobo as total_kobo
            from purchase_orders p where p.supplier_id = ${id} order by p.created_at desc`),
        db.execute(sql`select sp.*, u.name as recorded_by, p.number as po_number from supplier_payments sp left join users u on u.id = sp.recorded_by_id
            left join purchase_orders p on p.id = sp.purchase_order_id where sp.supplier_id = ${id} order by sp.paid_at desc, sp.created_at desc`),
    ])
    return { ...s, balanceKobo: Number(bal.rows[0].balance), purchaseOrders: orders.rows, payments: pays.rows }
}

export async function saveSupplier(input, actor, id) {
    const r = id ? await db.update(suppliers).set(input).where(eq(suppliers.id, id)).returning() : await db.insert(suppliers).values(input).returning()
    if (!r[0]) throw notFound('Supplier')
    await audit({ actor, action: id ? 'supplier.update' : 'supplier.create', entityType: 'supplier', entityId: r[0].id, data: { name: r[0].name } })
    return r[0]
}

export async function recordSupplierPayment(input, actor) {
    return db.transaction(async (tx) => {
        const s = (await tx.select().from(suppliers).where(eq(suppliers.id, input.supplierId)))[0]
        if (!s) throw notFound('Supplier')
        if (input.purchaseOrderId) {
            const p = (await tx.select().from(po).where(and(eq(po.id, input.purchaseOrderId), eq(po.supplierId, s.id))))[0]
            if (!p) throw badRequest('That purchase order does not belong to this supplier')
        }
        const r = await tx.insert(supplierPayments).values({ ...input, recordedById: actor?.id }).returning()
        await audit({ actor, action: 'supplier.payment', entityType: 'supplier', entityId: s.id, data: { amountKobo: input.amountKobo, reference: input.reference } }, tx)
        return r[0]
    })
}

export async function listPurchaseOrders({ status, supplierId, page = 1, perPage = 25 } = {}) {
    const where = [sql`true`]
    if (status) where.push(sql`p.status = ${status}`)
    if (supplierId) where.push(sql`p.supplier_id = ${supplierId}`)
    const w = sql.join(where, sql` and `)
    const r = await db.execute(sql`select p.*, s.name as supplier_name,
        (select coalesce(sum(quantity_ordered * unit_cost_kobo),0) from purchase_order_items i where i.purchase_order_id = p.id) + p.shipping_kobo + p.other_costs_kobo as total_kobo,
        (select coalesce(sum(quantity_ordered),0)::int from purchase_order_items i where i.purchase_order_id = p.id) as qty_ordered,
        (select coalesce(sum(quantity_received),0)::int from purchase_order_items i where i.purchase_order_id = p.id) as qty_received
        from purchase_orders p join suppliers s on s.id = p.supplier_id where ${w} order by p.created_at desc limit ${perPage} offset ${(page - 1) * perPage}`)
    const c = await db.execute(sql`select count(*)::int as n from purchase_orders p where ${w}`)
    return { items: r.rows, total: c.rows[0].n, page, perPage, pages: Math.max(1, Math.ceil(c.rows[0].n / perPage)) }
}

export async function getPurchaseOrder(id) {
    const p = (await db.execute(sql`select p.*, s.name as supplier_name, s.phone as supplier_phone, u.name as created_by
        from purchase_orders p join suppliers s on s.id = p.supplier_id left join users u on u.id = p.created_by_id where p.id = ${id}`)).rows[0]
    if (!p) throw notFound('Purchase order')
    const items = await db.execute(sql`select i.*, v.sku, v.name as variant_name, v.tracking, pr.name as product_name
        from purchase_order_items i join product_variants v on v.id = i.variant_id join products pr on pr.id = v.product_id
        where i.purchase_order_id = ${id} order by pr.name`)
    const subtotal = items.rows.reduce((s, i) => s + i.quantity_ordered * Number(i.unit_cost_kobo), 0)
    return { ...p, items: items.rows, subtotalKobo: subtotal, totalKobo: subtotal + Number(p.shipping_kobo) + Number(p.other_costs_kobo) }
}

export async function savePurchaseOrder(input, actor, id) {
    return db.transaction(async (tx) => {
        let poId = id
        if (id) {
            const existing = (await tx.select().from(po).where(eq(po.id, id)).for('update'))[0]
            if (!existing) throw notFound('Purchase order')
            if (existing.status !== 'DRAFT') throw conflict('Only draft purchase orders can be edited')
            await tx.update(po).set({ supplierId: input.supplierId, expectedAt: input.expectedAt || null, shippingKobo: input.shippingKobo, otherCostsKobo: input.otherCostsKobo, notes: input.notes, updatedAt: new Date() }).where(eq(po.id, id))
            await tx.delete(poi).where(eq(poi.purchaseOrderId, id))
        } else {
            const number = await nextNumber(tx, 'PO', 'PO')
            poId = (await tx.insert(po).values({ number, supplierId: input.supplierId, expectedAt: input.expectedAt || null, shippingKobo: input.shippingKobo, otherCostsKobo: input.otherCostsKobo, notes: input.notes, createdById: actor?.id }).returning({ id: po.id }))[0].id
        }
        await tx.insert(poi).values(input.items.map((i) => ({ purchaseOrderId: poId, variantId: i.variantId, quantityOrdered: i.quantity, unitCostKobo: i.unitCostKobo })))
        await audit({ actor, action: id ? 'po.update' : 'po.create', entityType: 'purchase_order', entityId: poId }, tx)
        return { id: poId }
    })
}

export async function setPurchaseOrderStatus(id, status, actor) {
    return db.transaction(async (tx) => {
        const p = (await tx.select().from(po).where(eq(po.id, id)).for('update'))[0]
        if (!p) throw notFound('Purchase order')
        const allowed = { DRAFT: ['ORDERED', 'CANCELLED'], ORDERED: ['CANCELLED'], PARTIALLY_RECEIVED: ['RECEIVED'] }
        if (!allowed[p.status]?.includes(status)) throw badRequest(`Can't change a ${p.status.toLowerCase()} purchase order to ${status.toLowerCase()}`)
        await tx.update(po).set({ status, orderedAt: status === 'ORDERED' ? new Date() : p.orderedAt, updatedAt: new Date() }).where(eq(po.id, id))
        await audit({ actor, action: `po.${status.toLowerCase()}`, entityType: 'purchase_order', entityId: id, data: { number: p.number } }, tx)
        return { ok: true }
    })
}

/** Receive goods against a PO: items = [{ itemId, quantity, units: [{imei1, imei2, serialNumber}] }] */
export async function receivePurchaseOrder(id, items, actor) {
    return db.transaction(async (tx) => {
        const p = (await tx.select().from(po).where(eq(po.id, id)).for('update'))[0]
        if (!p) throw notFound('Purchase order')
        if (!['ORDERED', 'PARTIALLY_RECEIVED', 'DRAFT'].includes(p.status)) throw conflict(`This purchase order is ${p.status.toLowerCase()}`)
        const lines = await tx.select().from(poi).where(eq(poi.purchaseOrderId, id)).orderBy(asc(poi.id)).for('update')
        let received = 0
        for (const r of items) {
            const line = lines.find((l) => l.id === r.itemId)
            if (!line) throw badRequest('Unknown purchase order line')
            const v = (await tx.select({ tracking: pv.tracking }).from(pv).where(eq(pv.id, line.variantId)))[0]
            const qty = v.tracking === 'SERIALIZED' ? (r.units || []).length : Number(r.quantity || 0)
            if (!qty) continue
            if (line.quantityReceived + qty > line.quantityOrdered) throw badRequest(`Receiving more than ordered (${line.quantityOrdered - line.quantityReceived} outstanding)`)
            await receiveStockTx(tx, { variantId: line.variantId, quantity: qty, unitCostKobo: line.unitCostKobo, units: r.units || [], type: 'RECEIPT', reason: `PO ${p.number}`, refType: 'purchase_order', refId: p.id, purchaseOrderId: p.id }, actor)
            await tx.update(poi).set({ quantityReceived: line.quantityReceived + qty }).where(eq(poi.id, line.id))
            line.quantityReceived += qty
            received += qty
        }
        if (!received) throw badRequest('Enter quantities (or IMEIs) to receive')
        const done = lines.every((l) => l.quantityReceived >= l.quantityOrdered)
        await tx.update(po).set({ status: done ? 'RECEIVED' : 'PARTIALLY_RECEIVED', orderedAt: p.orderedAt || new Date(), updatedAt: new Date() }).where(eq(po.id, id))
        await audit({ actor, action: 'po.receive', entityType: 'purchase_order', entityId: id, data: { number: p.number, received } }, tx)
        return { received, status: done ? 'RECEIVED' : 'PARTIALLY_RECEIVED' }
    })
}
