// Integration tests for the core business flows against a real PostgreSQL database.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { db, schema, pool } from '@/lib/server/db'
import * as orders from '@/lib/server/services/orders'
import * as inventory from '@/lib/server/services/inventory'
import * as purchasing from '@/lib/server/services/purchasing'
import * as finance from '@/lib/server/services/finance'
import { loadPermissions } from '@/lib/server/auth'

let actor
const variantBySku = async (sku) => (await db.select().from(schema.productVariants).where(eq(schema.productVariants.sku, sku)))[0]
const customer = { customerName: 'Amina Bello', customerPhone: '08031234567', customerEmail: null, deliveryMethod: 'DELIVERY', shipState: 'LA', shipCity: 'Ikeja', shipAddress: '12 Allen Avenue' }

beforeAll(async () => {
    const u = (await db.select().from(schema.users).limit(1))[0]
    actor = { id: u.id, name: u.name }
})
afterAll(async () => { await pool.end() })

describe('checkout & reservations', () => {
    it('reserves stock and prices from the database', async () => {
        const v = await variantBySku('D-ORM-20W-PD-W')
        const r = await orders.checkout({ ...customer, items: [{ variantId: v.id, quantity: 2 }] }, 'idem-1')
        expect(r.number).toMatch(/^ICN-\d{4}-\d{6}$/)
        const after = await variantBySku('D-ORM-20W-PD-W')
        expect(after.reserved).toBe(v.reserved + 2)
        expect(after.onHand).toBe(v.onHand)
        const o = (await db.select().from(schema.orders).where(eq(schema.orders.number, r.number)))[0]
        expect(o.subtotalKobo).toBe(v.priceKobo * 2)
        expect(o.deliveryFeeKobo).toBe(550000) // Lagos zone, below free threshold
        expect(o.totalKobo).toBe(v.priceKobo * 2 + 550000)
        expect(o.status).toBe('PENDING')
    })
    it('is idempotent for the same Idempotency-Key', async () => {
        const v = await variantBySku('D-ORM-20W-PD-W')
        const r1 = await orders.checkout({ ...customer, items: [{ variantId: v.id, quantity: 2 }] }, 'idem-1')
        const after = await variantBySku('D-ORM-20W-PD-W')
        expect(after.reserved).toBe(v.reserved) // no double reservation
        expect(r1.number).toBeTruthy()
    })
    it('refuses to oversell', async () => {
        const v = await variantBySku('INF-HOT40-8128-BLA') // 2 units
        await expect(orders.checkout({ ...customer, items: [{ variantId: v.id, quantity: 3 }] })).rejects.toThrow(/Only 2 left/)
    })
    it('applies a valid coupon and rejects a bad one', async () => {
        const v = await variantBySku('D-ISEL-ANC-HP')
        const q = await orders.quote({ items: [{ variantId: v.id, quantity: 1 }], shipState: 'KD', couponCode: 'WELCOME5' })
        expect(q.discountKobo).toBe(Math.round(v.priceKobo * 0.05))
        const bad = await orders.quote({ items: [{ variantId: v.id, quantity: 1 }], shipState: 'KD', couponCode: 'NOPE' })
        expect(bad.couponError).toBeTruthy()
    })
    it('releases stock when the reservation expires', async () => {
        const v = await variantBySku('D-ORM-PB20K-225')
        const r = await orders.checkout({ ...customer, items: [{ variantId: v.id, quantity: 3 }] })
        await db.update(schema.orders).set({ reservedUntil: new Date(Date.now() - 1000) }).where(eq(schema.orders.number, r.number))
        await orders.releaseExpiredReservations()
        const o = (await db.select().from(schema.orders).where(eq(schema.orders.number, r.number)))[0]
        expect(o.status).toBe('CANCELLED')
        expect((await variantBySku('D-ORM-PB20K-225')).reserved).toBe(v.reserved)
    })
})

describe('payment confirmation & fulfilment with IMEI', () => {
    let order, item, phoneVariant
    it('confirms a bank transfer (server-side) and blocks double confirmation', async () => {
        phoneVariant = await variantBySku('TEC-SPARK10-8128-BLU')
        const r = await orders.checkout({ ...customer, customerPhone: '08099990000', items: [{ variantId: phoneVariant.id, quantity: 1 }] })
        order = (await db.select().from(schema.orders).where(eq(schema.orders.number, r.number)))[0]
        await expect(orders.updateOrderStatus(order.id, { status: 'PROCESSING' }, actor)).rejects.toThrow(/Confirm payment/)
        const res = await orders.confirmPayment(order.id, { amountKobo: order.totalKobo, reference: 'TRF123' }, actor)
        expect(res.fullyPaid).toBe(true)
        await expect(orders.confirmPayment(order.id, { amountKobo: 100 }, actor)).rejects.toThrow(/already/)
        const o = (await db.select().from(schema.orders).where(eq(schema.orders.id, order.id)))[0]
        expect(o.status).toBe('CONFIRMED')
        expect(o.paymentStatus).toBe('PAID')
    })
    it('requires an IMEI to dispatch a phone, then marks it SOLD to the customer', async () => {
        item = (await db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, order.id)))[0]
        await expect(orders.updateOrderStatus(order.id, { status: 'SHIPPED' }, actor)).rejects.toThrow(/IMEI/)
        const unit = (await inventory.availableSerials([phoneVariant.id]))[0]
        await orders.updateOrderStatus(order.id, { status: 'SHIPPED', serials: { [item.id]: [unit.imei1] }, trackingRef: 'GIG-1' }, actor)
        const u = (await db.select().from(schema.serialUnits).where(eq(schema.serialUnits.id, unit.id)))[0]
        expect(u.status).toBe('SOLD')
        expect(u.orderId).toBe(order.id)
        expect(u.customerId).toBe(order.customerId)
        const v = await variantBySku('TEC-SPARK10-8128-BLU')
        expect(v.onHand).toBe(phoneVariant.onHand - 1)
        expect(v.reserved).toBe(phoneVariant.reserved)
        const mv = await db.select().from(schema.stockMovements).where(sql`ref_id = ${order.id} and type = 'SALE'`)
        expect(mv).toHaveLength(1)
        expect(Number(mv[0].unitCostKobo)).toBe(Number(u.costKobo))
    })
    it('records a return (restock) and a refund', async () => {
        await orders.updateOrderStatus(order.id, { status: 'DELIVERED' }, actor)
        const sold = (await db.select().from(schema.serialUnits).where(eq(schema.serialUnits.orderItemId, item.id)))[0]
        await orders.recordReturn(order.id, { orderItemId: item.id, quantity: 1, condition: 'RESTOCK', serialUnitId: sold.id, reason: 'Changed mind' }, actor)
        const u = (await db.select().from(schema.serialUnits).where(eq(schema.serialUnits.id, sold.id)))[0]
        expect(u.status).toBe('AVAILABLE')
        expect((await variantBySku('TEC-SPARK10-8128-BLU')).onHand).toBe(phoneVariant.onHand)
        await expect(orders.recordRefund(order.id, { amountKobo: order.totalKobo + 1, reason: 'x' }, actor)).rejects.toThrow(/exceeds/)
        await orders.recordRefund(order.id, { amountKobo: order.totalKobo, reason: 'Returned' }, actor)
        const o = (await db.select().from(schema.orders).where(eq(schema.orders.id, order.id)))[0]
        expect(o.paymentStatus).toBe('REFUNDED')
        expect(o.status).toBe('REFUNDED')
    })
})

describe('in-store sale (POS)', () => {
    it('sells immediately, issues stock and records payment', async () => {
        const v = await variantBySku('D-ISEL-CTC100')
        const r = await orders.createInStoreSale({ items: [{ variantId: v.id, quantity: 2 }], paymentMethod: 'CASH', customerName: 'Walk-in' }, actor)
        const o = (await db.select().from(schema.orders).where(eq(schema.orders.id, r.id)))[0]
        expect(o.status).toBe('DELIVERED')
        expect(o.paymentStatus).toBe('PAID')
        expect((await variantBySku('D-ISEL-CTC100')).onHand).toBe(v.onHand - 2)
    })
    it('rejects a phone sale without IMEI', async () => {
        const v = await variantBySku('TEC-SPARK20-8256-GRE')
        await expect(orders.createInStoreSale({ items: [{ variantId: v.id, quantity: 1 }], paymentMethod: 'POS' }, actor)).rejects.toThrow(/IMEI/)
    })
})

describe('inventory', () => {
    it('updates weighted-average cost on receipt', async () => {
        const v = await variantBySku('D-ISEL-WPAD15') // 20 @ ₦5,500
        await inventory.receiveStock({ variantId: v.id, quantity: 2, unitCostKobo: 450000 }, actor)
        const after = await variantBySku('D-ISEL-WPAD15')
        expect(after.onHand).toBe(v.onHand + 2)
        expect(after.costKobo).toBe(Math.round((v.onHand * v.costKobo + 2 * 450000) / (v.onHand + 2)))
    })
    it('rejects duplicate and invalid IMEIs', async () => {
        const v = await variantBySku('INF-SMART9-4128-CYA')
        const existing = (await inventory.availableSerials([v.id]))[0]
        await expect(inventory.receiveStock({ variantId: v.id, unitCostKobo: 100, units: [{ imei1: existing.imei1 }] }, actor)).rejects.toThrow(/already registered/)
        await expect(inventory.receiveStock({ variantId: v.id, unitCostKobo: 100, units: [{ imei1: '123456789012345' }] }, actor)).rejects.toThrow(/Invalid IMEI/)
        await expect(inventory.receiveStock({ variantId: v.id, unitCostKobo: 100, units: [{ imei1: '490154203237518' }, { imei1: '490154203237518' }] }, actor)).rejects.toThrow(/twice/)
    })
    it('cannot adjust below reserved stock', async () => {
        const v = await variantBySku('D-ORM-20W-PD-W')
        await expect(inventory.adjustStock({ variantId: v.id, delta: -(v.onHand), reason: 'test' }, actor)).rejects.toThrow(/reserved/)
    })
    it('keeps the audit log and stock ledger append-only', async () => {
        await expect(db.execute(sql`update audit_logs set action = 'x'`)).rejects.toThrow()
        await expect(db.execute(sql`delete from stock_movements`)).rejects.toThrow()
    })
})

describe('purchasing', () => {
    it('receives a PO with IMEIs and updates supplier balance', async () => {
        const sup = await purchasing.saveSupplier({ name: 'Slot Distribution', isActive: true }, actor)
        const v = await variantBySku('INF-SMART9-4128-CYA')
        const { id } = await purchasing.savePurchaseOrder({ supplierId: sup.id, shippingKobo: 500000, otherCostsKobo: 0, items: [{ variantId: v.id, quantity: 2, unitCostKobo: 11000000 }] }, actor)
        await purchasing.setPurchaseOrderStatus(id, 'ORDERED', actor)
        const po = await purchasing.getPurchaseOrder(id)
        await purchasing.receivePurchaseOrder(id, [{ itemId: po.items[0].id, units: [{ imei1: '490154203237518' }, { imei1: '356938035643809' }] }], actor)
        const after = await purchasing.getPurchaseOrder(id)
        expect(after.status).toBe('RECEIVED')
        expect((await variantBySku('INF-SMART9-4128-CYA')).onHand).toBe(v.onHand + 2)
        const s = await purchasing.getSupplier(sup.id)
        expect(s.balanceKobo).toBe(2 * 11000000 + 500000)
        await purchasing.recordSupplierPayment({ supplierId: sup.id, amountKobo: 10000000, paidAt: '2026-12-19' }, actor)
        expect((await purchasing.getSupplier(sup.id)).balanceKobo).toBe(2 * 11000000 + 500000 - 10000000)
    })
})

describe('finance', () => {
    it('separates revenue from profit and subtracts expenses', async () => {
        const cat = (await db.select().from(schema.expenseCategories).limit(1))[0]
        const today = finance.resolveRange({ preset: 'today' }).from
        await finance.saveExpense({ categoryId: cat.id, amountKobo: 1000000, description: 'Generator fuel', paidAt: today }, actor)
        const p = await finance.profitAndLoss(today, today)
        expect(p.revenueKobo).toBeGreaterThan(0)
        expect(p.netSalesKobo).toBe(p.revenueKobo - p.discountsKobo - p.refundsKobo)
        expect(p.grossProfitKobo).toBe(p.netSalesKobo - p.cogsKobo)
        expect(p.netProfitKobo).toBe(p.grossProfitKobo + p.deliveryIncomeKobo - p.expensesKobo)
        expect(p.expensesKobo).toBe(1000000)
        const d = await finance.dashboard({ preset: '7d' })
        expect(d.series.length).toBe(7)
        expect(d.topProducts.length).toBeGreaterThan(0)
    })
})

describe('permissions', () => {
    it('applies GRANT/DENY overrides on top of the role', async () => {
        const role = (await db.select().from(schema.roles).where(eq(schema.roles.key, 'SALES_REP')))[0]
        const u = (await db.insert(schema.users).values({ email: 'rep@test.local', name: 'Rep', roleId: role.id, passwordHash: 'x' }).returning())[0]
        await db.insert(schema.userPermissionOverrides).values([{ userId: u.id, permission: 'pos.sell', effect: 'DENY' }, { userId: u.id, permission: 'reports.view', effect: 'GRANT' }])
        const perms = await loadPermissions(u.id, role.id, 'SALES_REP')
        expect(perms).not.toContain('pos.sell')
        expect(perms).toContain('reports.view')
        expect(perms).not.toContain('finance.view')
    })
})
