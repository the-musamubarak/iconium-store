import 'server-only'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import { db, schema } from '../db'
import { audit } from '../audit'
import { nextNumber } from '../counters'
import { notifyStaff, sendEmail } from '../notify'
import { getStoreSettings } from '../settings'
import { randomToken } from '../auth'
import crypto from 'node:crypto'
import { paystackEnabled, initializeTransaction, verifyTransaction } from '../paystack'
import { checkLowStock } from './inventory'
import { badRequest, conflict, notFound, AppError } from '../errors'
import { naira } from '@/lib/money'
import { normalizePhone, stateName } from '@/lib/ng'

const { orders, orderItems, orderEvents, productVariants: pv, products, serialUnits, stockMovements, payments, paymentReceipts,
    customers, coupons, deliveryZones, refunds, returns: returnsT, reviews } = schema

export const ORDER_FLOW = ['PENDING', 'CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH', 'SHIPPED', 'DELIVERED']
const ISSUE_STATUSES = ['READY_FOR_DISPATCH', 'SHIPPED', 'DELIVERED']
export const NEXT_STATUSES = {
    PENDING: ['CANCELLED'],
    CONFIRMED: ['PROCESSING', 'READY_FOR_DISPATCH', 'SHIPPED', 'DELIVERED', 'CANCELLED'],
    PROCESSING: ['READY_FOR_DISPATCH', 'SHIPPED', 'DELIVERED', 'CANCELLED'],
    READY_FOR_DISPATCH: ['SHIPPED', 'DELIVERED'],
    SHIPPED: ['DELIVERED'],
    DELIVERED: [], CANCELLED: [], RETURNED: [], REFUNDED: [],
}
const WALK_IN_PHONE = '00000000000'

// ------------------------------------------------------------------ pricing

export function couponDiscount(coupon, subtotalKobo) {
    if (!coupon) return 0
    let d = coupon.type === 'PERCENT' ? Math.round((subtotalKobo * Number(coupon.value)) / 100) : Number(coupon.value)
    if (coupon.maxDiscountKobo) d = Math.min(d, Number(coupon.maxDiscountKobo))
    d = Math.round(d / 100) * 100 // whole naira, so customers transfer round amounts
    return Math.max(0, Math.min(d, subtotalKobo))
}

export function couponProblem(coupon, subtotalKobo, now = new Date()) {
    if (!coupon || !coupon.isActive) return 'This coupon code is not valid'
    if (coupon.startsAt && new Date(coupon.startsAt) > now) return 'This coupon is not active yet'
    if (coupon.expiresAt && new Date(coupon.expiresAt) <= now) return 'This coupon has expired'
    if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) return 'This coupon has reached its usage limit'
    if (subtotalKobo < Number(coupon.minOrderKobo || 0)) return `This coupon needs a minimum order of ${naira(coupon.minOrderKobo)}`
    return null
}

export function deliveryFeeFor(zone, merchandiseKobo) {
    if (!zone) return 0
    if (zone.freeThresholdKobo != null && merchandiseKobo >= Number(zone.freeThresholdKobo)) return 0
    return Number(zone.feeKobo)
}

async function findZone(tx, state) {
    if (!state) return null
    const zones = await tx.select().from(deliveryZones).where(eq(deliveryZones.isActive, true)).orderBy(asc(deliveryZones.sortOrder))
    return zones.find((z) => Array.isArray(z.states) && z.states.includes(state)) || zones.find((z) => !z.states?.length) || null
}

/**
 * Build a priced quote from the database. With lock=true (inside checkout) variant rows are locked FOR UPDATE.
 */
export async function buildQuote(tx, { items, deliveryMethod = 'DELIVERY', shipState, couponCode }, { lock = false } = {}) {
    const merged = new Map()
    for (const i of items) merged.set(i.variantId, (merged.get(i.variantId) || 0) + Number(i.quantity))
    const ids = [...merged.keys()].sort()
    if (!ids.length) throw badRequest('Your cart is empty')
    let q = tx.select({ v: pv, p: { id: products.id, name: products.name, status: products.status, slug: products.slug } })
        .from(pv).innerJoin(products, eq(products.id, pv.productId)).where(inArray(pv.id, ids)).orderBy(asc(pv.id))
    if (lock) q = q.for('update', { of: pv })
    const rows = await q
    const problems = []
    const lines = []
    for (const id of ids) {
        const row = rows.find((r) => r.v.id === id)
        const qty = merged.get(id)
        if (!row || !row.v.isActive || row.p.status !== 'PUBLISHED') { problems.push({ variantId: id, message: 'This item is no longer available' }); continue }
        const available = row.v.onHand - row.v.reserved
        if (available < qty) { problems.push({ variantId: id, message: available > 0 ? `Only ${available} left of ${row.p.name}` : `${row.p.name} is out of stock`, available }); continue }
        lines.push({ variant: row.v, product: row.p, quantity: qty, unitPriceKobo: row.v.priceKobo, lineTotalKobo: row.v.priceKobo * qty })
    }
    const subtotalKobo = lines.reduce((s, l) => s + l.lineTotalKobo, 0)
    let coupon = null, couponError = null, discountKobo = 0
    if (couponCode) {
        const c = (await tx.select().from(coupons).where(eq(coupons.code, couponCode.trim().toUpperCase())).limit(1))[0]
        couponError = couponProblem(c, subtotalKobo)
        if (!couponError) { coupon = c; discountKobo = couponDiscount(c, subtotalKobo) }
    }
    const settings = await getStoreSettings(tx)
    let zone = null, deliveryFeeKobo = 0, deliveryError = null
    if (deliveryMethod === 'PICKUP') {
        if (!settings.pickupEnabled) deliveryError = 'Store pickup is not available'
    } else if (shipState) {
        zone = await findZone(tx, shipState)
        if (!zone) deliveryError = `We don't deliver to ${stateName(shipState)} yet. Please contact us.`
        else deliveryFeeKobo = deliveryFeeFor(zone, subtotalKobo - discountKobo)
    }
    return {
        lines, problems, subtotalKobo, discountKobo, deliveryFeeKobo, totalKobo: subtotalKobo - discountKobo + deliveryFeeKobo,
        coupon, couponError, zone, deliveryError, settings,
    }
}

export async function quote(input) {
    const q = await buildQuote(db, input)
    return {
        lines: q.lines.map((l) => ({ variantId: l.variant.id, name: l.product.name, variantName: l.variant.name, quantity: l.quantity, unitPriceKobo: l.unitPriceKobo, lineTotalKobo: l.lineTotalKobo })),
        problems: q.problems, subtotalKobo: q.subtotalKobo, discountKobo: q.discountKobo, deliveryFeeKobo: q.deliveryFeeKobo, totalKobo: q.totalKobo,
        coupon: q.coupon ? { code: q.coupon.code, description: q.coupon.description } : null, couponError: q.couponError,
        zone: q.zone ? { name: q.zone.name, etaMinDays: q.zone.etaMinDays, etaMaxDays: q.zone.etaMaxDays, freeThresholdKobo: q.zone.freeThresholdKobo } : null,
        deliveryError: q.deliveryError,
    }
}

// ------------------------------------------------------------------ customers

async function upsertCustomer(tx, { name, phone, email, state, city, address }) {
    const r = await tx.insert(customers).values({ name, phone, email, state, city, address })
        .onConflictDoUpdate({
            target: customers.phone,
            set: { name, email: sql`coalesce(excluded.email, ${customers.email})`, state: sql`coalesce(excluded.state, ${customers.state})`,
                city: sql`coalesce(excluded.city, ${customers.city})`, address: sql`coalesce(excluded.address, ${customers.address})`, updatedAt: new Date() },
        }).returning({ id: customers.id })
    return r[0].id
}

async function addEvent(tx, orderId, ev) {
    await tx.insert(orderEvents).values({ orderId, ...ev })
}

// ------------------------------------------------------------------ online checkout

export async function checkout(input, idempotencyKey) {
    if (input.website) throw badRequest('Invalid submission')
    await releaseExpiredReservations().catch(() => {})
    const result = await db.transaction(async (tx) => {
        if (idempotencyKey) {
            const prev = (await tx.select({ number: orders.number, accessToken: orders.accessToken }).from(orders).where(eq(orders.idempotencyKey, idempotencyKey)).limit(1))[0]
            if (prev) return { ...prev, duplicate: true }
        }
        const q = await buildQuote(tx, input, { lock: true })
        if (q.problems.length) throw new AppError('CART_CHANGED', q.problems[0].message, 409, { problems: q.problems })
        if (input.couponCode && q.couponError) throw new AppError('COUPON_INVALID', q.couponError, 409)
        if (q.deliveryError) throw new AppError('DELIVERY_UNAVAILABLE', q.deliveryError, 409)
        const payOnline = input.paymentMethod === 'PAYSTACK'
        if (payOnline && !paystackEnabled()) throw new AppError('PAYSTACK_OFF', 'Online card payment is not available right now. Please choose bank transfer.', 409)

        const customerId = await upsertCustomer(tx, {
            name: input.customerName, phone: input.customerPhone, email: input.customerEmail,
            state: input.shipState, city: input.shipCity, address: input.shipAddress,
        })
        const number = await nextNumber(tx, 'ORD', 'ICN')
        const accessToken = randomToken(24)
        const reservedUntil = new Date(Date.now() + Number(q.settings.reservationHours || 24) * 3600e3)
        const order = (await tx.insert(orders).values({
            number, accessToken, customerId, channel: 'ONLINE', status: 'PENDING', paymentStatus: 'UNPAID', paymentMethod: payOnline ? 'PAYSTACK' : 'BANK_TRANSFER',
            subtotalKobo: q.subtotalKobo, discountKobo: q.discountKobo, deliveryFeeKobo: q.deliveryFeeKobo, totalKobo: q.totalKobo,
            couponId: q.coupon?.id || null, couponCode: q.coupon?.code || null,
            customerName: input.customerName, customerPhone: input.customerPhone, customerEmail: input.customerEmail,
            deliveryMethod: input.deliveryMethod, shipState: input.deliveryMethod === 'DELIVERY' ? input.shipState : null,
            shipCity: input.deliveryMethod === 'DELIVERY' ? input.shipCity : null, shipAddress: input.deliveryMethod === 'DELIVERY' ? input.shipAddress : null,
            shipLandmark: input.shipLandmark, deliveryZoneId: q.zone?.id || null, customerNote: input.customerNote,
            idempotencyKey: idempotencyKey || null, reservedUntil,
        }).returning())[0]

        await tx.insert(orderItems).values(q.lines.map((l) => ({
            orderId: order.id, variantId: l.variant.id, productId: l.product.id, productName: l.product.name,
            variantName: l.variant.name, sku: l.variant.sku, tracking: l.variant.tracking, quantity: l.quantity,
            unitPriceKobo: l.unitPriceKobo, lineTotalKobo: l.lineTotalKobo,
        })))
        for (const l of q.lines) {
            await tx.update(pv).set({ reserved: sql`${pv.reserved} + ${l.quantity}` }).where(eq(pv.id, l.variant.id))
        }
        if (q.coupon) {
            const upd = await tx.update(coupons).set({ usedCount: sql`${coupons.usedCount} + 1` })
                .where(and(eq(coupons.id, q.coupon.id), sql`(${coupons.usageLimit} is null or ${coupons.usedCount} < ${coupons.usageLimit})`)).returning({ id: coupons.id })
            if (!upd.length) throw new AppError('COUPON_INVALID', 'This coupon has reached its usage limit', 409)
        }
        await addEvent(tx, order.id, { type: 'STATUS', toStatus: 'PENDING', note: payOnline ? 'Order placed online — awaiting card/online payment (Paystack)' : 'Order placed online — awaiting bank transfer', isInternal: false })
        await notifyStaff({ type: 'NEW_ORDER', title: `New order ${number}`, body: `${input.customerName} • ${naira(q.totalKobo)} • ${payOnline ? 'paying with Paystack' : 'awaiting bank transfer'}`, link: `/admin/orders/${order.id}` }, tx)
        for (const l of q.lines) await checkLowStock(tx, l.variant.id)
        return { number, accessToken, totalKobo: q.totalKobo, email: input.customerEmail, name: input.customerName, settings: q.settings, payOnline }
    })
    if (!result.duplicate && result.email && !result.payOnline) {
        const s = result.settings
        sendEmail({
            to: result.email, template: 'order_placed', subject: `Your ICONIUM order ${result.number}`,
            text: `Hi ${result.name},\n\nThanks for your order ${result.number}. Total: ${naira(result.totalKobo)}.\n\nPay by bank transfer:\nBank: ${s.bankName}\nAccount name: ${s.accountName}\nAccount number: ${s.accountNumber}\nReference: ${result.number}\n\nThen upload your receipt here: ${siteUrl()}/order/${result.number}?t=${result.accessToken}\nor send it on WhatsApp to ${s.whatsappNumber}.\n\nICONIUM — ${s.tagline}`,
        }).catch(() => {})
    }
    return { number: result.number, accessToken: result.accessToken }
}

const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')

// ------------------------------------------------------------------ customer-facing order access

const PUBLIC_EVENTS_FILTER = eq(orderEvents.isInternal, false)

async function publicOrderView(order) {
    const [items, events, receipts] = await Promise.all([
        db.select({ id: orderItems.id, productId: orderItems.productId, productName: orderItems.productName, variantName: orderItems.variantName,
            quantity: orderItems.quantity, unitPriceKobo: orderItems.unitPriceKobo, lineTotalKobo: orderItems.lineTotalKobo,
            slug: products.slug, image: sql`(select url from product_images pi where pi.product_id = ${orderItems.productId} order by sort_order limit 1)` })
            .from(orderItems).innerJoin(products, eq(products.id, orderItems.productId)).where(eq(orderItems.orderId, order.id)),
        db.select({ toStatus: orderEvents.toStatus, note: orderEvents.note, createdAt: orderEvents.createdAt }).from(orderEvents)
            .where(and(eq(orderEvents.orderId, order.id), PUBLIC_EVENTS_FILTER)).orderBy(asc(orderEvents.createdAt)),
        db.select({ id: paymentReceipts.id, status: paymentReceipts.status, createdAt: paymentReceipts.createdAt, reviewNote: paymentReceipts.reviewNote })
            .from(paymentReceipts).where(eq(paymentReceipts.orderId, order.id)).orderBy(desc(paymentReceipts.createdAt)),
    ])
    const reviewed = await db.select({ productId: reviews.productId }).from(reviews).where(eq(reviews.orderId, order.id))
    return {
        number: order.number, status: order.status, paymentStatus: order.paymentStatus, paymentMethod: order.paymentMethod, hasEmail: !!order.customerEmail, placedAt: order.placedAt, paidAt: order.paidAt,
        subtotalKobo: order.subtotalKobo, discountKobo: order.discountKobo, deliveryFeeKobo: order.deliveryFeeKobo, totalKobo: order.totalKobo,
        couponCode: order.couponCode, customerName: order.customerName, customerPhone: order.customerPhone, deliveryMethod: order.deliveryMethod,
        shipState: order.shipState, shipCity: order.shipCity, shipAddress: order.shipAddress, trackingRef: order.trackingRef,
        reservedUntil: order.reservedUntil, items, events, receipts, reviewedProductIds: reviewed.map((r) => r.productId),
    }
}

export async function getOrderByToken(number, token) {
    const o = (await db.select().from(orders).where(eq(orders.number, String(number).toUpperCase())).limit(1))[0]
    if (!o || !token || o.accessToken !== token) return null
    return publicOrderView(o)
}

export async function trackOrder(number, phone) {
    const n = normalizePhone(phone)
    if (!n) return null
    const o = (await db.select().from(orders).where(and(eq(orders.number, String(number).trim().toUpperCase()), eq(orders.customerPhone, n))).limit(1))[0]
    if (!o) return null
    return { ...(await publicOrderView(o)), accessToken: o.accessToken }
}

export async function uploadReceipt({ number, token, file, senderName }, store) {
    const o = (await db.select().from(orders).where(eq(orders.number, String(number).toUpperCase())).limit(1))[0]
    if (!o || o.accessToken !== token) throw notFound('Order')
    if (['PAID', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(o.paymentStatus)) throw conflict('Payment for this order has already been confirmed')
    const count = await db.select({ n: sql`count(*)::int` }).from(paymentReceipts).where(eq(paymentReceipts.orderId, o.id))
    if (count[0].n >= 5) throw conflict('Too many receipts uploaded for this order. Please contact us on WhatsApp.')
    const saved = await store(file)
    const settings = await getStoreSettings()
    await db.transaction(async (tx) => {
        await tx.insert(paymentReceipts).values({ orderId: o.id, url: saved.url, mimeType: saved.mimeType, sizeBytes: saved.sizeBytes, senderName: senderName || null })
        const extend = o.status === 'PENDING' ? new Date(Math.max(new Date(o.reservedUntil || 0).getTime(), Date.now() + Number(settings.receiptExtensionHours || 24) * 3600e3)) : o.reservedUntil
        await tx.update(orders).set({ paymentStatus: 'AWAITING_CONFIRMATION', reservedUntil: extend, updatedAt: new Date() }).where(eq(orders.id, o.id))
        await addEvent(tx, o.id, { type: 'RECEIPT', note: 'Payment receipt uploaded — awaiting confirmation', isInternal: false })
        await notifyStaff({ type: 'RECEIPT', permission: 'orders.confirm_payment', title: `Receipt uploaded for ${o.number}`, body: `${o.customerName} • ${naira(o.totalKobo)}${o.status === 'CANCELLED' ? ' • ORDER WAS CANCELLED (expired)' : ''}`, link: `/admin/orders/${o.id}` }, tx)
    })
    return { ok: true }
}

/** Cancel unpaid online orders whose reservation expired and release their stock. Safe to call often. */
export async function releaseExpiredReservations() {
    const expired = await db.select({ id: orders.id }).from(orders)
        .where(and(eq(orders.status, 'PENDING'), eq(orders.paymentStatus, 'UNPAID'), sql`${orders.reservedUntil} < now()`)).limit(50)
    let released = 0
    for (const { id } of expired) {
        try { await cancelOrder(id, { reason: 'Payment not received before reservation expired', system: true }, null); released++ } catch (e) { if (!(e instanceof AppError)) throw e }
    }
    return { released }
}

// ------------------------------------------------------------------ Paystack (online payment)

const paystackRef = (number) => `${number}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
const orderNumberFromRef = (ref) => String(ref || '').split('-').slice(0, 3).join('-')

/** Customer clicks "Pay with Paystack": returns the Paystack checkout URL for the order's balance. */
export async function startPaystackPayment({ number, token, email }, origin) {
    const o = (await db.select().from(orders).where(eq(orders.number, String(number).toUpperCase())).limit(1))[0]
    if (!o || o.accessToken !== token) throw notFound('Order')
    if (['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(o.paymentStatus)) throw conflict('This order has already been paid')
    if (o.status === 'CANCELLED') throw conflict('This order was cancelled because payment was not received in time. Please place a new order or chat with us on WhatsApp.')
    if (o.status !== 'PENDING') throw conflict('This order can no longer be paid online')
    const payEmail = o.customerEmail || email
    if (!payEmail) throw new AppError('EMAIL_REQUIRED', 'Enter your email address — Paystack sends your payment receipt there.', 400)
    const paidSoFar = Number((await db.select({ s: sql`coalesce(sum(${payments.amountKobo}),0)` }).from(payments).where(eq(payments.orderId, o.id)))[0].s)
    const due = o.totalKobo - paidSoFar
    if (due <= 0) throw conflict('Nothing left to pay on this order')
    const reference = paystackRef(o.number)
    const data = await initializeTransaction({
        email: payEmail, amountKobo: due, reference,
        callbackUrl: `${origin}/order/${o.number}?t=${encodeURIComponent(o.accessToken)}`,
        metadata: {
            order_number: o.number, cancel_action: `${origin}/order/${o.number}?t=${encodeURIComponent(o.accessToken)}`,
            custom_fields: [
                { display_name: 'Order', variable_name: 'order_number', value: o.number },
                { display_name: 'Customer', variable_name: 'customer_name', value: o.customerName },
                { display_name: 'Phone', variable_name: 'customer_phone', value: o.customerPhone },
            ],
        },
    })
    // Keep the items reserved for at least 1 hour while the customer completes payment.
    const minHold = new Date(Date.now() + 3600e3)
    await db.transaction(async (tx) => {
        await tx.update(orders).set({
            paymentMethod: 'PAYSTACK', customerEmail: o.customerEmail || payEmail,
            reservedUntil: o.reservedUntil && new Date(o.reservedUntil) > minHold ? o.reservedUntil : minHold, updatedAt: new Date(),
        }).where(eq(orders.id, o.id))
        await addEvent(tx, o.id, { type: 'NOTE', note: `Paystack checkout opened (ref ${reference}, ${naira(due)})`, isInternal: true })
    })
    return { authorizationUrl: data.authorization_url, reference }
}

/**
 * Verify a Paystack payment with Paystack's API and, if it succeeded, mark the order paid.
 * Called from the customer's return redirect AND from the webhook; safe to call any number of times.
 * Returns { status: 'success' | 'failed' | 'abandoned' | 'pending' | 'problem', number }
 */
export async function settlePaystackPayment(reference, { source = 'callback' } = {}) {
    const t = await verifyTransaction(reference)
    const ref = t.reference || reference
    const number = t.metadata?.order_number || orderNumberFromRef(ref)
    if (t.status !== 'success') return { status: ['failed', 'abandoned', 'reversed'].includes(t.status) ? (t.status === 'abandoned' ? 'abandoned' : 'failed') : 'pending', number }
    const o = (await db.select().from(orders).where(eq(orders.number, number)).limit(1))[0]
    if (!o) { console.error('[paystack] payment for unknown order', ref); return { status: 'problem', number } }
    const already = async () => (await db.select({ id: payments.id }).from(payments).where(and(eq(payments.orderId, o.id), eq(payments.reference, ref))).limit(1))[0]
    if (await already()) return { status: 'success', number }

    const problem = async (why) => {
        await notifyStaff({ type: 'PAYMENT_PROBLEM', permission: 'orders.confirm_payment', title: `⚠️ Paystack payment needs attention — ${o.number}`, body: `${naira(t.amount)} received (ref ${ref}). ${why}`, link: `/admin/orders/${o.id}` })
        await addOrderNote(o.id, `Paystack payment ${ref} of ${naira(t.amount)} received but NOT applied automatically: ${why}`, true, null)
        return { status: 'problem', number }
    }
    if (t.currency && t.currency !== 'NGN') return problem(`Unexpected currency ${t.currency}.`)
    if (['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(o.paymentStatus)) return problem('The order was already paid — this looks like a double payment. Refund it from the Paystack dashboard.')
    const paidSoFar = Number((await db.select({ s: sql`coalesce(sum(${payments.amountKobo}),0)` }).from(payments).where(eq(payments.orderId, o.id)))[0].s)
    if (Number(t.amount) !== o.totalKobo - paidSoFar) return problem(`Amount does not match the balance due (${naira(o.totalKobo - paidSoFar)}).`)
    try {
        await confirmPayment(o.id, {
            amountKobo: Number(t.amount), method: 'PAYSTACK', reference: ref,
            note: `Paystack ${t.channel || ''}${t.authorization?.bank ? ` • ${t.authorization.bank}` : ''}${t.authorization?.last4 ? ` • ****${t.authorization.last4}` : ''} • via ${source}`.trim(),
        }, null)
    } catch (e) {
        if (await already()) return { status: 'success', number } // the webhook and the redirect raced; the other one won
        if (e instanceof AppError) return problem(e.message)
        throw e
    }
    return { status: 'success', number }
}

// ------------------------------------------------------------------ admin: payments

export async function confirmPayment(orderId, { amountKobo, method = 'BANK_TRANSFER', reference, receiptId, note }, actor) {
    const res = await db.transaction(async (tx) => {
        const o = (await tx.select().from(orders).where(eq(orders.id, orderId)).for('update'))[0]
        if (!o) throw notFound('Order')
        if (['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(o.paymentStatus)) throw conflict('This order is already marked as paid')
        if (['RETURNED', 'REFUNDED'].includes(o.status)) throw conflict('This order is closed')
        const amount = Number(amountKobo ?? o.totalKobo)
        if (!Number.isInteger(amount) || amount <= 0) throw badRequest('Enter the amount received')
        const paidSoFar = Number((await tx.select({ s: sql`coalesce(sum(${payments.amountKobo}),0)` }).from(payments).where(eq(payments.orderId, o.id)))[0].s)
        if (paidSoFar + amount > o.totalKobo) throw badRequest(`Amount exceeds the balance due (${naira(o.totalKobo - paidSoFar)})`)

        // Late payment on an order that expired: re-reserve stock if it's still available.
        if (o.status === 'CANCELLED') {
            const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, o.id)).orderBy(asc(orderItems.variantId))
            for (const it of items) {
                const v = (await tx.select().from(pv).where(eq(pv.id, it.variantId)).for('update'))[0]
                if (v.onHand - v.reserved < it.quantity) throw conflict(`Can't reopen: ${it.productName} no longer has enough stock (${Math.max(v.onHand - v.reserved, 0)} available). Refund the customer instead.`)
                await tx.update(pv).set({ reserved: v.reserved + it.quantity }).where(eq(pv.id, v.id))
            }
            await addEvent(tx, o.id, { type: 'STATUS', fromStatus: 'CANCELLED', toStatus: 'PENDING', note: 'Reopened after late payment', actorId: actor?.id })
        }
        await tx.insert(payments).values({ orderId: o.id, method, amountKobo: amount, reference: reference || null, receiptId: receiptId || null, note: note || null, confirmedById: actor?.id })
        const fullyPaid = paidSoFar + amount >= o.totalKobo
        const newStatus = fullyPaid && ['PENDING', 'CANCELLED'].includes(o.status) ? 'CONFIRMED' : o.status === 'CANCELLED' ? 'PENDING' : o.status
        await tx.update(orders).set({
            paymentStatus: fullyPaid ? 'PAID' : 'AWAITING_CONFIRMATION', paymentMethod: method, paidAt: fullyPaid ? new Date() : null,
            status: newStatus, reservedUntil: fullyPaid ? null : o.reservedUntil, cancelledAt: null, updatedAt: new Date(),
        }).where(eq(orders.id, o.id))
        if (receiptId) await tx.update(paymentReceipts).set({ status: 'ACCEPTED', reviewedById: actor?.id, reviewedAt: new Date() }).where(and(eq(paymentReceipts.id, receiptId), eq(paymentReceipts.orderId, o.id)))
        await addEvent(tx, o.id, { type: 'PAYMENT', note: `${fullyPaid ? 'Payment confirmed' : 'Part payment recorded'}: ${naira(amount)} via ${method === 'PAYSTACK' ? 'Paystack' : method.replace('_', ' ').toLowerCase()}${reference ? ` (ref ${reference})` : ''}`, isInternal: false, actorId: actor?.id })
        if (newStatus !== o.status) await addEvent(tx, o.id, { type: 'STATUS', fromStatus: o.status, toStatus: newStatus, isInternal: false, actorId: actor?.id })
        await audit({ actor, action: 'order.payment_confirmed', entityType: 'order', entityId: o.id, data: { number: o.number, amountKobo: amount, method, reference } }, tx)
        if (fullyPaid) {
            const how = method === 'PAYSTACK' ? 'paid online via Paystack' : `payment confirmed by ${actor?.name || 'staff'}`
            await notifyStaff({ type: 'PAID', title: `✅ ${o.number} is PAID — ready to process`, body: `${o.customerName} • ${naira(o.totalKobo)} • ${how}`, link: `/admin/orders/${o.id}` }, tx)
        }
        return { order: o, fullyPaid, amount }
    })
    if (res.fullyPaid && res.order.customerEmail) {
        sendEmail({ to: res.order.customerEmail, template: 'payment_confirmed', subject: `Payment confirmed — ${res.order.number}`,
            text: `Hi ${res.order.customerName},\n\nWe've confirmed your payment of ${naira(res.amount)} for order ${res.order.number}. We're preparing it now.\n\nTrack it: ${siteUrl()}/order/${res.order.number}?t=${res.order.accessToken}\n\nThank you for shopping with ICONIUM.` }).catch(() => {})
    }
    return { fullyPaid: res.fullyPaid }
}

export async function rejectReceipt(orderId, receiptId, note, actor) {
    return db.transaction(async (tx) => {
        const r = await tx.update(paymentReceipts).set({ status: 'REJECTED', reviewedById: actor?.id, reviewedAt: new Date(), reviewNote: note || null })
            .where(and(eq(paymentReceipts.id, receiptId), eq(paymentReceipts.orderId, orderId), eq(paymentReceipts.status, 'PENDING'))).returning()
        if (!r[0]) throw notFound('Pending receipt')
        const pending = await tx.select({ n: sql`count(*)::int` }).from(paymentReceipts).where(and(eq(paymentReceipts.orderId, orderId), eq(paymentReceipts.status, 'PENDING')))
        const paid = await tx.select({ n: sql`count(*)::int` }).from(payments).where(eq(payments.orderId, orderId))
        if (!pending[0].n && !paid[0].n) await tx.update(orders).set({ paymentStatus: 'UNPAID', updatedAt: new Date() }).where(and(eq(orders.id, orderId), eq(orders.paymentStatus, 'AWAITING_CONFIRMATION')))
        await addEvent(tx, orderId, { type: 'RECEIPT', note: `Receipt could not be verified${note ? ': ' + note : ''}. Please contact us on WhatsApp.`, isInternal: false, actorId: actor?.id })
        await audit({ actor, action: 'order.receipt_rejected', entityType: 'order', entityId: orderId, data: { receiptId, note } }, tx)
        return r[0]
    })
}

// ------------------------------------------------------------------ admin: fulfilment

/**
 * Convert reservations into sales: decrement stock, record SALE movements with cost (for COGS),
 * mark IMEI units SOLD and link them to the customer. `serials` = { [orderItemId]: [serialUnitId|imei, ...] }
 */
async function issueStockTx(tx, order, serials = {}, actor, { fromReserved = true } = {}) {
    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id)).orderBy(asc(orderItems.variantId))
    if (items.some((i) => i.unitCostKobo != null)) return // already issued
    for (const it of items) {
        const v = (await tx.select().from(pv).where(eq(pv.id, it.variantId)).for('update'))[0]
        let unitCost = v.costKobo
        if (it.tracking === 'SERIALIZED') {
            const wanted = (serials[it.id] || []).map((s) => String(s).trim()).filter(Boolean)
            if (wanted.length !== it.quantity) throw new AppError('IMEI_REQUIRED', `Select ${it.quantity} IMEI/serial unit(s) for ${it.productName}`, 400, { orderItemId: it.id })
            const units = await tx.select().from(serialUnits).where(and(eq(serialUnits.variantId, v.id),
                sql`(${serialUnits.id}::text in ${sql`(${sql.join(wanted.map((w) => sql`${w}`), sql`, `)})`} or ${serialUnits.imei1} in ${sql`(${sql.join(wanted.map((w) => sql`${w}`), sql`, `)})`} or ${serialUnits.serialNumber} in ${sql`(${sql.join(wanted.map((w) => sql`${w}`), sql`, `)})`})`)).for('update')
            if (units.length !== it.quantity) throw new AppError('IMEI_INVALID', `Some IMEIs for ${it.productName} were not found for this exact variant`, 400, { orderItemId: it.id })
            const bad = units.find((u) => u.status !== 'AVAILABLE')
            if (bad) throw new AppError('IMEI_UNAVAILABLE', `IMEI ${bad.imei1 || bad.serialNumber} is ${bad.status.toLowerCase()}, not available`, 409, { orderItemId: it.id })
            unitCost = Math.round(units.reduce((s, u) => s + Number(u.costKobo), 0) / units.length)
            await tx.update(serialUnits).set({ status: 'SOLD', orderId: order.id, orderItemId: it.id, customerId: order.customerId, soldAt: new Date(), updatedAt: new Date() })
                .where(inArray(serialUnits.id, units.map((u) => u.id)))
            await tx.insert(stockMovements).values(units.map((u) => ({ variantId: v.id, type: 'SALE', quantity: -1, unitCostKobo: Number(u.costKobo), refType: 'order', refId: order.id, serialUnitId: u.id, createdById: actor?.id })))
        } else {
            await tx.insert(stockMovements).values({ variantId: v.id, type: 'SALE', quantity: -it.quantity, unitCostKobo: unitCost, refType: 'order', refId: order.id, createdById: actor?.id })
        }
        const newReserved = fromReserved ? v.reserved - it.quantity : v.reserved
        if (v.onHand - it.quantity < 0 || newReserved < 0 || newReserved > v.onHand - it.quantity) throw conflict(`Not enough stock of ${it.productName} (${it.sku})`)
        await tx.update(pv).set({ onHand: v.onHand - it.quantity, reserved: newReserved, updatedAt: new Date() }).where(eq(pv.id, v.id))
        await tx.update(orderItems).set({ unitCostKobo: unitCost }).where(eq(orderItems.id, it.id))
        await checkLowStock(tx, v.id)
    }
}

export async function updateOrderStatus(orderId, { status, note, trackingRef, serials }, actor) {
    if (status === 'CANCELLED') return cancelOrder(orderId, { reason: note }, actor)
    const res = await db.transaction(async (tx) => {
        const o = (await tx.select().from(orders).where(eq(orders.id, orderId)).for('update'))[0]
        if (!o) throw notFound('Order')
        if (status === o.status) {
            if (trackingRef !== undefined) await tx.update(orders).set({ trackingRef, updatedAt: new Date() }).where(eq(orders.id, o.id))
            return { order: o, changed: false }
        }
        if (o.paymentStatus !== 'PAID' && ORDER_FLOW.indexOf(status) >= 1) throw badRequest('Confirm payment before processing this order')
        if (!NEXT_STATUSES[o.status]?.includes(status)) throw badRequest(`Can't move an order from ${o.status} to ${status}`)
        if (ISSUE_STATUSES.includes(status)) await issueStockTx(tx, o, serials, actor)
        const now = new Date()
        await tx.update(orders).set({
            status, updatedAt: now, trackingRef: trackingRef ?? o.trackingRef,
            dispatchedAt: ['SHIPPED', 'DELIVERED'].includes(status) && !o.dispatchedAt ? now : o.dispatchedAt,
            deliveredAt: status === 'DELIVERED' ? now : o.deliveredAt,
        }).where(eq(orders.id, o.id))
        await addEvent(tx, o.id, { type: 'STATUS', fromStatus: o.status, toStatus: status, note: note || null, isInternal: false, actorId: actor?.id })
        await audit({ actor, action: 'order.status', entityType: 'order', entityId: o.id, data: { number: o.number, from: o.status, to: status } }, tx)
        return { order: o, changed: true }
    })
    if (res.changed && res.order.customerEmail && ['SHIPPED', 'DELIVERED', 'READY_FOR_DISPATCH'].includes(status)) {
        const label = { SHIPPED: 'has been shipped', DELIVERED: 'has been delivered', READY_FOR_DISPATCH: 'is ready' }[status]
        sendEmail({ to: res.order.customerEmail, template: 'order_status', subject: `Your order ${res.order.number} ${label}`,
            text: `Hi ${res.order.customerName},\n\nYour order ${res.order.number} ${label}.${trackingRef ? `\nTracking reference: ${trackingRef}` : ''}\n\nTrack it: ${siteUrl()}/order/${res.order.number}?t=${res.order.accessToken}\n\nICONIUM` }).catch(() => {})
    }
    return { ok: true }
}

export async function cancelOrder(orderId, { reason, system = false } = {}, actor) {
    return db.transaction(async (tx) => {
        const o = (await tx.select().from(orders).where(eq(orders.id, orderId)).for('update'))[0]
        if (!o) throw notFound('Order')
        if (!NEXT_STATUSES[o.status]?.includes('CANCELLED')) throw badRequest(`An order that is ${o.status.toLowerCase().replace(/_/g, ' ')} can't be cancelled${['DELIVERED', 'SHIPPED'].includes(o.status) ? ' — record a return instead' : ''}`)
        if (system && o.paymentStatus !== 'UNPAID') throw new AppError('SKIP', 'Payment in progress', 409)
        const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, o.id)).orderBy(asc(orderItems.variantId))
        if (!items.some((i) => i.unitCostKobo != null)) {
            for (const it of items) await tx.update(pv).set({ reserved: sql`greatest(${pv.reserved} - ${it.quantity}, 0)` }).where(eq(pv.id, it.variantId))
        }
        if (o.couponId) await tx.update(coupons).set({ usedCount: sql`greatest(${coupons.usedCount} - 1, 0)` }).where(eq(coupons.id, o.couponId))
        await tx.update(orders).set({ status: 'CANCELLED', cancelledAt: new Date(), reservedUntil: null, updatedAt: new Date() }).where(eq(orders.id, o.id))
        const paidNote = o.paymentStatus === 'PAID' ? ' Payment was received — record a refund.' : ''
        await addEvent(tx, o.id, { type: 'STATUS', fromStatus: o.status, toStatus: 'CANCELLED', note: (reason || 'Order cancelled') + paidNote, isInternal: false, actorId: actor?.id })
        await audit({ actor, action: system ? 'order.expired' : 'order.cancel', entityType: 'order', entityId: o.id, data: { number: o.number, reason } }, tx)
        return { ok: true, refundNeeded: o.paymentStatus === 'PAID' }
    })
}

export async function addOrderNote(orderId, note, isInternal, actor) {
    const o = (await db.select({ id: orders.id }).from(orders).where(eq(orders.id, orderId)))[0]
    if (!o) throw notFound('Order')
    await db.insert(orderEvents).values({ orderId, type: 'NOTE', note, isInternal, actorId: actor?.id })
    return { ok: true }
}

// ------------------------------------------------------------------ in-store sale (POS)

export async function createInStoreSale(input, actor) {
    return db.transaction(async (tx) => {
        const phone = input.customerPhone ? normalizePhone(input.customerPhone) : null
        if (input.customerPhone && !phone) throw badRequest('Invalid customer phone number')
        const customerId = await upsertCustomer(tx, { name: input.customerName || 'Walk-in customer', phone: phone || WALK_IN_PHONE, email: input.customerEmail || null })
        const q = await buildQuote(tx, { items: input.items, deliveryMethod: 'PICKUP' }, { lock: true })
        if (q.problems.length) throw new AppError('STOCK', q.problems[0].message, 409, { problems: q.problems })
        // Optional manual line price overrides (negotiated price) — require products.update permission at the route level.
        let subtotal = 0
        const lines = q.lines.map((l) => {
            const override = input.items.find((i) => i.variantId === l.variant.id)?.unitPriceKobo
            const unit = override != null ? Number(override) : l.unitPriceKobo
            subtotal += unit * l.quantity
            return { ...l, unitPriceKobo: unit, lineTotalKobo: unit * l.quantity }
        })
        const discountKobo = Math.min(Number(input.discountKobo || 0), subtotal)
        const totalKobo = subtotal - discountKobo
        const amountPaid = Number(input.amountPaidKobo ?? totalKobo)
        if (amountPaid !== totalKobo) throw badRequest(`Amount paid must equal the total (${naira(totalKobo)})`)
        const number = await nextNumber(tx, 'ORD', 'ICN')
        const now = new Date()
        const order = (await tx.insert(orders).values({
            number, accessToken: randomToken(24), customerId, channel: input.channel || 'IN_STORE', status: 'DELIVERED', paymentStatus: totalKobo > 0 ? 'PAID' : 'PAID',
            paymentMethod: input.paymentMethod, subtotalKobo: subtotal, discountKobo, deliveryFeeKobo: 0, totalKobo,
            customerName: input.customerName || 'Walk-in customer', customerPhone: phone || WALK_IN_PHONE, customerEmail: input.customerEmail || null,
            deliveryMethod: 'PICKUP', customerNote: input.note || null, placedAt: now, paidAt: now, dispatchedAt: now, deliveredAt: now, createdById: actor?.id,
        }).returning())[0]
        const inserted = await tx.insert(orderItems).values(lines.map((l) => ({
            orderId: order.id, variantId: l.variant.id, productId: l.product.id, productName: l.product.name, variantName: l.variant.name,
            sku: l.variant.sku, tracking: l.variant.tracking, quantity: l.quantity, unitPriceKobo: l.unitPriceKobo, lineTotalKobo: l.lineTotalKobo,
        }))).returning({ id: orderItems.id, variantId: orderItems.variantId })
        const serials = {}
        for (const it of inserted) serials[it.id] = input.items.find((i) => i.variantId === it.variantId)?.serials || []
        await issueStockTx(tx, order, serials, actor, { fromReserved: false })
        if (totalKobo > 0) await tx.insert(payments).values({ orderId: order.id, method: input.paymentMethod, amountKobo: totalKobo, reference: input.reference || null, confirmedById: actor?.id })
        await addEvent(tx, order.id, { type: 'STATUS', toStatus: 'DELIVERED', note: `In-store sale (${input.paymentMethod.toLowerCase()}) by ${actor?.name || 'staff'}`, isInternal: false, actorId: actor?.id })
        await audit({ actor, action: 'pos.sale', entityType: 'order', entityId: order.id, data: { number, totalKobo, method: input.paymentMethod } }, tx)
        return { id: order.id, number, totalKobo }
    })
}

// ------------------------------------------------------------------ returns & refunds

export async function recordReturn(orderId, { orderItemId, quantity, condition, serialUnitId, reason }, actor) {
    return db.transaction(async (tx) => {
        const o = (await tx.select().from(orders).where(eq(orders.id, orderId)).for('update'))[0]
        if (!o) throw notFound('Order')
        const it = (await tx.select().from(orderItems).where(and(eq(orderItems.id, orderItemId), eq(orderItems.orderId, orderId))).for('update'))[0]
        if (!it) throw notFound('Order item')
        if (it.unitCostKobo == null) throw badRequest('Stock for this order has not been issued yet — cancel the order instead')
        const qty = Number(quantity)
        if (!Number.isInteger(qty) || qty < 1 || it.returnedQty + qty > it.quantity) throw badRequest(`You can return at most ${it.quantity - it.returnedQty} of this item`)
        const v = (await tx.select().from(pv).where(eq(pv.id, it.variantId)).for('update'))[0]
        let unitCost = Number(it.unitCostKobo), serial = null
        if (it.tracking === 'SERIALIZED') {
            if (qty !== 1) throw badRequest('Return phones one IMEI at a time')
            serial = (await tx.select().from(serialUnits).where(and(eq(serialUnits.id, serialUnitId || '00000000-0000-0000-0000-000000000000'), eq(serialUnits.orderItemId, it.id))).for('update'))[0]
            if (!serial || serial.status !== 'SOLD') throw badRequest('Select the IMEI being returned')
            unitCost = Number(serial.costKobo)
            await tx.update(serialUnits).set({ status: condition === 'RESTOCK' ? 'AVAILABLE' : 'DAMAGED', orderId: null, orderItemId: null, customerId: null, soldAt: null,
                notes: `${serial.notes ? serial.notes + '\n' : ''}Returned from ${o.number}: ${reason || ''}`, updatedAt: new Date() }).where(eq(serialUnits.id, serial.id))
        }
        await tx.update(pv).set({ onHand: v.onHand + (condition === 'RESTOCK' ? qty : 0), damaged: v.damaged + (condition === 'DAMAGED' ? qty : 0), updatedAt: new Date() }).where(eq(pv.id, v.id))
        await tx.insert(stockMovements).values({ variantId: v.id, type: 'RETURN', quantity: condition === 'RESTOCK' ? qty : 0, unitCostKobo: unitCost, reason: `${condition === 'DAMAGED' ? '[Damaged] ' : ''}${reason || 'Customer return'}`, refType: 'order', refId: o.id, serialUnitId: serial?.id || null, createdById: actor?.id })
        await tx.update(orderItems).set({ returnedQty: it.returnedQty + qty }).where(eq(orderItems.id, it.id))
        await tx.insert(returnsT).values({ orderId: o.id, orderItemId: it.id, quantity: qty, serialUnitId: serial?.id || null, condition, reason, createdById: actor?.id })
        const all = await tx.select().from(orderItems).where(eq(orderItems.orderId, o.id))
        const fullyReturned = all.every((x) => x.returnedQty >= x.quantity)
        if (fullyReturned && o.status !== 'REFUNDED') await tx.update(orders).set({ status: 'RETURNED', updatedAt: new Date() }).where(eq(orders.id, o.id))
        await addEvent(tx, o.id, { type: 'STATUS', fromStatus: o.status, toStatus: fullyReturned ? 'RETURNED' : o.status, note: `Returned ${qty} × ${it.productName}${serial ? ` (IMEI ${serial.imei1 || serial.serialNumber})` : ''} — ${condition === 'RESTOCK' ? 'back in stock' : 'damaged'}`, isInternal: false, actorId: actor?.id })
        await audit({ actor, action: 'order.return', entityType: 'order', entityId: o.id, data: { number: o.number, sku: it.sku, qty, condition, reason } }, tx)
        return { ok: true }
    })
}

export async function recordRefund(orderId, { amountKobo, reason, method, reference }, actor) {
    return db.transaction(async (tx) => {
        const o = (await tx.select().from(orders).where(eq(orders.id, orderId)).for('update'))[0]
        if (!o) throw notFound('Order')
        const paid = Number((await tx.select({ s: sql`coalesce(sum(${payments.amountKobo}),0)` }).from(payments).where(eq(payments.orderId, o.id)))[0].s)
        const refunded = Number((await tx.select({ s: sql`coalesce(sum(${refunds.amountKobo}),0)` }).from(refunds).where(eq(refunds.orderId, o.id)))[0].s)
        const amount = Number(amountKobo)
        if (!Number.isInteger(amount) || amount <= 0) throw badRequest('Enter the refund amount')
        if (refunded + amount > paid) throw badRequest(`Refund exceeds what was paid (${naira(paid - refunded)} refundable)`)
        await tx.insert(refunds).values({ orderId: o.id, amountKobo: amount, reason, method: method || null, reference: reference || null, createdById: actor?.id })
        const full = refunded + amount >= paid
        await tx.update(orders).set({ paymentStatus: full ? 'REFUNDED' : 'PARTIALLY_REFUNDED', status: full && ['RETURNED', 'CANCELLED', 'DELIVERED'].includes(o.status) ? 'REFUNDED' : o.status, updatedAt: new Date() }).where(eq(orders.id, o.id))
        await addEvent(tx, o.id, { type: 'PAYMENT', note: `Refund of ${naira(amount)} recorded${reference ? ` (ref ${reference})` : ''}: ${reason}`, isInternal: false, actorId: actor?.id })
        await audit({ actor, action: 'order.refund', entityType: 'order', entityId: o.id, data: { number: o.number, amountKobo: amount, reason, reference } }, tx)
        return { ok: true, fullyRefunded: full }
    })
}

// ------------------------------------------------------------------ admin queries

export async function adminListOrders({ q, status, paymentStatus, channel, from, to, page = 1, perPage = 25 }) {
    const where = [sql`true`]
    if (q) { const like = `%${q.trim()}%`; where.push(sql`(o.number ilike ${like} or o.customer_name ilike ${like} or o.customer_phone ilike ${like})`) }
    if (status) where.push(sql`o.status = ${status}`)
    if (paymentStatus) where.push(sql`o.payment_status = ${paymentStatus}`)
    if (channel) where.push(sql`o.channel = ${channel}`)
    if (from) where.push(sql`o.placed_at >= ${from}::date`)
    if (to) where.push(sql`o.placed_at < ${to}::date + 1`)
    const w = sql.join(where, sql` and `)
    const [rows, count] = await Promise.all([
        db.execute(sql`select o.id, o.number, o.status, o.payment_status, o.payment_method, o.channel, o.total_kobo, o.customer_name, o.customer_phone,
                o.ship_state, o.delivery_method, o.placed_at, o.reserved_until,
                (select count(*)::int from payment_receipts r where r.order_id = o.id and r.status = 'PENDING') as pending_receipts,
                (select coalesce(sum(quantity),0)::int from order_items i where i.order_id = o.id) as item_count
            from orders o where ${w} order by o.placed_at desc limit ${perPage} offset ${(page - 1) * perPage}`),
        db.execute(sql`select count(*)::int as n from orders o where ${w}`),
    ])
    return { items: rows.rows, total: count.rows[0].n, page, perPage, pages: Math.max(1, Math.ceil(count.rows[0].n / perPage)) }
}

export async function adminGetOrder(id) {
    const o = (await db.select().from(orders).where(eq(orders.id, id)).limit(1))[0]
    if (!o) throw notFound('Order')
    const [items, events, receipts, pays, refs, rets, serials, customer] = await Promise.all([
        db.select({ i: orderItems, image: sql`(select url from product_images pi where pi.product_id = ${orderItems.productId} order by sort_order limit 1)`, slug: products.slug })
            .from(orderItems).innerJoin(products, eq(products.id, orderItems.productId)).where(eq(orderItems.orderId, id)),
        db.execute(sql`select e.*, u.name as actor_name from order_events e left join users u on u.id = e.actor_id where e.order_id = ${id} order by e.created_at`),
        db.select().from(paymentReceipts).where(eq(paymentReceipts.orderId, id)).orderBy(desc(paymentReceipts.createdAt)),
        db.execute(sql`select p.*, u.name as confirmed_by from payments p left join users u on u.id = p.confirmed_by_id where p.order_id = ${id} order by p.confirmed_at`),
        db.execute(sql`select r.*, u.name as created_by from refunds r left join users u on u.id = r.created_by_id where r.order_id = ${id} order by r.created_at`),
        db.select().from(returnsT).where(eq(returnsT.orderId, id)),
        db.select().from(serialUnits).where(eq(serialUnits.orderId, id)),
        db.select().from(customers).where(eq(customers.id, o.customerId)).limit(1),
    ])
    return {
        ...o, customer: customer[0], items: items.map((r) => ({ ...r.i, image: r.image, slug: r.slug, serials: serials.filter((s) => s.orderItemId === r.i.id) })),
        events: events.rows, receipts, payments: pays.rows, refunds: refs.rows, returns: rets,
        paidKobo: pays.rows.reduce((s, p) => s + Number(p.amount_kobo), 0), refundedKobo: refs.rows.reduce((s, r) => s + Number(r.amount_kobo), 0),
        stockIssued: items.some((r) => r.i.unitCostKobo != null), nextStatuses: NEXT_STATUSES[o.status] || [],
    }
}

// ------------------------------------------------------------------ reviews (verified purchase, no account needed)

export async function submitReview({ number, token, productId, rating, title, body }) {
    const o = (await db.select().from(orders).where(eq(orders.number, String(number).toUpperCase())).limit(1))[0]
    if (!o || o.accessToken !== token) throw notFound('Order')
    if (o.status !== 'DELIVERED') throw badRequest('You can review items after your order is delivered')
    const item = await db.select({ id: orderItems.id }).from(orderItems).where(and(eq(orderItems.orderId, o.id), eq(orderItems.productId, productId))).limit(1)
    if (!item[0]) throw badRequest('This product is not in your order')
    await db.insert(reviews).values({ productId, orderId: o.id, customerName: o.customerName.split(' ')[0], rating, title, body, status: 'PENDING' })
    await notifyStaff({ type: 'REVIEW', permission: 'reviews.manage', title: 'New review to moderate', body: `${rating}★ from ${o.customerName}`, link: '/admin/reviews' })
    return { ok: true }
}
