// ICONIUM database schema (Drizzle ORM, PostgreSQL).
// Money is stored as integer KOBO (₦1 = 100 kobo) in bigint columns (mode: number).
import { sql } from 'drizzle-orm'
import {
    pgTable, uuid, text, varchar, integer, bigint, boolean, timestamp, date, jsonb,
    index, uniqueIndex, primaryKey, check, pgEnum,
} from 'drizzle-orm/pg-core'

const money = (name) => bigint(name, { mode: 'number' })
const id = () => uuid('id').primaryKey().defaultRandom()
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
const ts = (name) => timestamp(name, { withTimezone: true })

// ---------- enums ----------
export const userStatus = pgEnum('user_status', ['ACTIVE', 'SUSPENDED', 'DEACTIVATED'])
export const productType = pgEnum('product_type', ['PHONE', 'ACCESSORY', 'OTHER'])
export const productStatus = pgEnum('product_status', ['DRAFT', 'PUBLISHED', 'ARCHIVED'])
export const trackingMode = pgEnum('tracking_mode', ['QUANTITY', 'SERIALIZED'])
export const movementType = pgEnum('movement_type', ['OPENING', 'RECEIPT', 'SALE', 'RETURN', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'DAMAGE'])
export const serialStatus = pgEnum('serial_status', ['AVAILABLE', 'RESERVED', 'SOLD', 'RETURNED', 'DAMAGED'])
export const orderStatus = pgEnum('order_status', ['PENDING', 'CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED', 'REFUNDED'])
export const paymentStatus = pgEnum('payment_status', ['UNPAID', 'AWAITING_CONFIRMATION', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'])
export const paymentMethod = pgEnum('payment_method', ['BANK_TRANSFER', 'CASH', 'POS', 'OTHER', 'PAYSTACK'])
export const orderChannel = pgEnum('order_channel', ['ONLINE', 'IN_STORE', 'PHONE', 'WHATSAPP'])
export const receiptStatus = pgEnum('receipt_status', ['PENDING', 'ACCEPTED', 'REJECTED'])
export const poStatus = pgEnum('po_status', ['DRAFT', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'])
export const couponType = pgEnum('coupon_type', ['PERCENT', 'FIXED'])
export const reviewStatus = pgEnum('review_status', ['PENDING', 'APPROVED', 'REJECTED'])

// ---------- identity & access ----------
export const roles = pgTable('roles', {
    id: id(),
    key: varchar('key', { length: 40 }).notNull().unique(),
    name: text('name').notNull(),
    description: text('description'),
    isSystem: boolean('is_system').notNull().default(false),
    createdAt: createdAt(),
})

export const rolePermissions = pgTable('role_permissions', {
    roleId: uuid('role_id').notNull().references(() => roles.id, { onDelete: 'cascade' }),
    permission: varchar('permission', { length: 60 }).notNull(),
}, (t) => [primaryKey({ columns: [t.roleId, t.permission] })])

export const users = pgTable('users', {
    id: id(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    name: text('name').notNull(),
    phone: varchar('phone', { length: 20 }),
    jobTitle: text('job_title'),
    passwordHash: text('password_hash').notNull(),
    roleId: uuid('role_id').notNull().references(() => roles.id),
    status: userStatus('status').notNull().default('ACTIVE'),
    mustChangePassword: boolean('must_change_password').notNull().default(false),
    lastLoginAt: ts('last_login_at'),
    createdById: uuid('created_by_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
})

export const userPermissionOverrides = pgTable('user_permission_overrides', {
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    permission: varchar('permission', { length: 60 }).notNull(),
    effect: varchar('effect', { length: 5 }).notNull(), // GRANT | DENY
}, (t) => [primaryKey({ columns: [t.userId, t.permission] }), check('upo_effect', sql`${t.effect} in ('GRANT','DENY')`)])

export const sessions = pgTable('sessions', {
    id: id(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    ip: varchar('ip', { length: 64 }),
    userAgent: text('user_agent'),
    expiresAt: ts('expires_at').notNull(),
    reauthAt: ts('reauth_at').notNull().defaultNow(),
    lastSeenAt: ts('last_seen_at').notNull().defaultNow(),
    revokedAt: ts('revoked_at'),
    createdAt: createdAt(),
}, (t) => [index('sessions_user_idx').on(t.userId)])

export const loginEvents = pgTable('login_events', {
    id: id(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    email: varchar('email', { length: 255 }).notNull(),
    success: boolean('success').notNull(),
    reason: text('reason'),
    ip: varchar('ip', { length: 64 }),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
}, (t) => [index('login_events_email_idx').on(t.email, t.createdAt), index('login_events_ip_idx').on(t.ip, t.createdAt)])

// ---------- customers ----------
export const customers = pgTable('customers', {
    id: id(),
    name: text('name').notNull(),
    phone: varchar('phone', { length: 20 }).notNull().unique(), // normalised 0XXXXXXXXXX
    email: varchar('email', { length: 255 }),
    state: varchar('state', { length: 4 }),
    city: text('city'),
    address: text('address'),
    notes: text('notes'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => [index('customers_name_idx').on(t.name)])

// ---------- catalogue ----------
export const categories = pgTable('categories', {
    id: id(),
    name: text('name').notNull(),
    slug: varchar('slug', { length: 120 }).notNull().unique(),
    parentId: uuid('parent_id'),
    description: text('description'),
    imageUrl: text('image_url'),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
})

export const brands = pgTable('brands', {
    id: id(),
    name: text('name').notNull(),
    slug: varchar('slug', { length: 120 }).notNull().unique(),
    logoUrl: text('logo_url'),
    description: text('description'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
})

export const products = pgTable('products', {
    id: id(),
    name: text('name').notNull(),
    slug: varchar('slug', { length: 160 }).notNull().unique(),
    type: productType('type').notNull().default('OTHER'),
    brandId: uuid('brand_id').references(() => brands.id, { onDelete: 'set null' }),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    shortDescription: text('short_description'),
    description: text('description'),
    specs: jsonb('specs').notNull().default([]), // [{label, value}]
    warrantyMonths: integer('warranty_months').notNull().default(0),
    warrantyText: text('warranty_text'),
    status: productStatus('status').notNull().default('DRAFT'),
    isFeatured: boolean('is_featured').notNull().default(false),
    isNewArrival: boolean('is_new_arrival').notNull().default(false),
    isOfficialStore: boolean('is_official_store').notNull().default(true),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    publishedAt: ts('published_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => [
    index('products_status_cat_idx').on(t.status, t.categoryId),
    index('products_status_brand_idx').on(t.status, t.brandId),
])

export const productVariants = pgTable('product_variants', {
    id: id(),
    productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
    sku: varchar('sku', { length: 64 }).notNull().unique(),
    name: text('name').notNull().default('Default'),
    attributes: jsonb('attributes').notNull().default({}), // {ram, storage, colour, condition, network, size, compatibility, type}
    priceKobo: money('price_kobo').notNull(),
    compareAtKobo: money('compare_at_kobo'),
    costKobo: money('cost_kobo').notNull().default(0), // weighted-average unit cost
    tracking: trackingMode('tracking').notNull().default('QUANTITY'),
    lowStockThreshold: integer('low_stock_threshold').notNull().default(3),
    onHand: integer('on_hand').notNull().default(0),
    reserved: integer('reserved').notNull().default(0),
    damaged: integer('damaged').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => [
    index('variants_product_idx').on(t.productId),
    check('variants_qty_nonneg', sql`${t.onHand} >= 0 and ${t.reserved} >= 0 and ${t.damaged} >= 0 and ${t.reserved} <= ${t.onHand}`),
    check('variants_money_nonneg', sql`${t.priceKobo} >= 0 and ${t.costKobo} >= 0`),
])

export const productImages = pgTable('product_images', {
    id: id(),
    productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    alt: text('alt'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: createdAt(),
}, (t) => [index('images_product_idx').on(t.productId, t.sortOrder)])

// ---------- inventory ----------
export const serialUnits = pgTable('serial_units', {
    id: id(),
    variantId: uuid('variant_id').notNull().references(() => productVariants.id),
    imei1: varchar('imei1', { length: 20 }).unique(),
    imei2: varchar('imei2', { length: 20 }).unique(),
    serialNumber: varchar('serial_number', { length: 64 }).unique(),
    status: serialStatus('status').notNull().default('AVAILABLE'),
    costKobo: money('cost_kobo').notNull().default(0),
    purchaseOrderId: uuid('purchase_order_id'),
    orderId: uuid('order_id'),
    orderItemId: uuid('order_item_id'),
    customerId: uuid('customer_id'),
    soldAt: ts('sold_at'),
    notes: text('notes'),
    createdById: uuid('created_by_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => [
    index('serial_variant_status_idx').on(t.variantId, t.status),
    index('serial_order_idx').on(t.orderId),
    check('serial_identifier', sql`${t.imei1} is not null or ${t.serialNumber} is not null`),
])

export const stockMovements = pgTable('stock_movements', {
    id: id(),
    variantId: uuid('variant_id').notNull().references(() => productVariants.id),
    type: movementType('type').notNull(),
    quantity: integer('quantity').notNull(), // signed: + into stock, - out of stock
    unitCostKobo: money('unit_cost_kobo').notNull().default(0),
    reason: text('reason'),
    refType: varchar('ref_type', { length: 30 }),
    refId: uuid('ref_id'),
    serialUnitId: uuid('serial_unit_id'),
    createdById: uuid('created_by_id'),
    createdAt: createdAt(),
}, (t) => [index('movements_variant_idx').on(t.variantId, t.createdAt), index('movements_ref_idx').on(t.refType, t.refId), index('movements_type_date_idx').on(t.type, t.createdAt)])

// ---------- purchasing ----------
export const suppliers = pgTable('suppliers', {
    id: id(),
    name: text('name').notNull(),
    contactName: text('contact_name'),
    phone: varchar('phone', { length: 20 }),
    email: varchar('email', { length: 255 }),
    address: text('address'),
    bankName: text('bank_name'),
    accountName: text('account_name'),
    accountNumber: varchar('account_number', { length: 20 }),
    notes: text('notes'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
})

export const purchaseOrders = pgTable('purchase_orders', {
    id: id(),
    number: varchar('number', { length: 30 }).notNull().unique(),
    supplierId: uuid('supplier_id').notNull().references(() => suppliers.id),
    status: poStatus('status').notNull().default('DRAFT'),
    orderedAt: ts('ordered_at'),
    expectedAt: date('expected_at'),
    shippingKobo: money('shipping_kobo').notNull().default(0),
    otherCostsKobo: money('other_costs_kobo').notNull().default(0),
    notes: text('notes'),
    createdById: uuid('created_by_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => [index('po_supplier_idx').on(t.supplierId)])

export const purchaseOrderItems = pgTable('purchase_order_items', {
    id: id(),
    purchaseOrderId: uuid('purchase_order_id').notNull().references(() => purchaseOrders.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id').notNull().references(() => productVariants.id),
    quantityOrdered: integer('quantity_ordered').notNull(),
    quantityReceived: integer('quantity_received').notNull().default(0),
    unitCostKobo: money('unit_cost_kobo').notNull(),
}, (t) => [check('poi_qty', sql`${t.quantityOrdered} > 0 and ${t.quantityReceived} >= 0 and ${t.quantityReceived} <= ${t.quantityOrdered}`)])

export const supplierPayments = pgTable('supplier_payments', {
    id: id(),
    supplierId: uuid('supplier_id').notNull().references(() => suppliers.id),
    purchaseOrderId: uuid('purchase_order_id').references(() => purchaseOrders.id),
    amountKobo: money('amount_kobo').notNull(),
    method: text('method'),
    reference: text('reference'),
    paidAt: date('paid_at').notNull(),
    notes: text('notes'),
    recordedById: uuid('recorded_by_id'),
    createdAt: createdAt(),
}, (t) => [check('sp_amount', sql`${t.amountKobo} > 0`)])

// ---------- sales ----------
export const deliveryZones = pgTable('delivery_zones', {
    id: id(),
    name: text('name').notNull(),
    states: jsonb('states').notNull().default([]), // array of state codes
    feeKobo: money('fee_kobo').notNull().default(0),
    freeThresholdKobo: money('free_threshold_kobo'),
    etaMinDays: integer('eta_min_days').notNull().default(1),
    etaMaxDays: integer('eta_max_days').notNull().default(3),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: createdAt(),
})

export const coupons = pgTable('coupons', {
    id: id(),
    code: varchar('code', { length: 40 }).notNull().unique(),
    description: text('description'),
    type: couponType('type').notNull().default('PERCENT'),
    value: money('value').notNull(), // PERCENT: 1-100 ; FIXED: amount in kobo
    minOrderKobo: money('min_order_kobo').notNull().default(0),
    maxDiscountKobo: money('max_discount_kobo'),
    startsAt: ts('starts_at'),
    expiresAt: ts('expires_at'),
    usageLimit: integer('usage_limit'),
    usedCount: integer('used_count').notNull().default(0),
    isPublic: boolean('is_public').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
})

export const orders = pgTable('orders', {
    id: id(),
    number: varchar('number', { length: 30 }).notNull().unique(),
    accessToken: varchar('access_token', { length: 64 }).notNull(),
    customerId: uuid('customer_id').notNull().references(() => customers.id),
    channel: orderChannel('channel').notNull().default('ONLINE'),
    status: orderStatus('status').notNull().default('PENDING'),
    paymentStatus: paymentStatus('payment_status').notNull().default('UNPAID'),
    paymentMethod: paymentMethod('payment_method').notNull().default('BANK_TRANSFER'),
    subtotalKobo: money('subtotal_kobo').notNull(),
    discountKobo: money('discount_kobo').notNull().default(0),
    deliveryFeeKobo: money('delivery_fee_kobo').notNull().default(0),
    totalKobo: money('total_kobo').notNull(),
    couponId: uuid('coupon_id').references(() => coupons.id),
    couponCode: varchar('coupon_code', { length: 40 }),
    customerName: text('customer_name').notNull(),
    customerPhone: varchar('customer_phone', { length: 20 }).notNull(),
    customerEmail: varchar('customer_email', { length: 255 }),
    shipState: varchar('ship_state', { length: 4 }),
    shipCity: text('ship_city'),
    shipAddress: text('ship_address'),
    shipLandmark: text('ship_landmark'),
    deliveryZoneId: uuid('delivery_zone_id').references(() => deliveryZones.id),
    deliveryMethod: varchar('delivery_method', { length: 20 }).notNull().default('DELIVERY'), // DELIVERY | PICKUP
    trackingRef: text('tracking_ref'),
    customerNote: text('customer_note'),
    idempotencyKey: varchar('idempotency_key', { length: 80 }).unique(),
    reservedUntil: ts('reserved_until'),
    placedAt: ts('placed_at').notNull().defaultNow(),
    paidAt: ts('paid_at'),
    dispatchedAt: ts('dispatched_at'),
    deliveredAt: ts('delivered_at'),
    cancelledAt: ts('cancelled_at'),
    createdById: uuid('created_by_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
}, (t) => [
    index('orders_status_idx').on(t.status, t.placedAt),
    index('orders_paid_idx').on(t.paidAt),
    index('orders_customer_idx').on(t.customerId),
    index('orders_phone_idx').on(t.customerPhone),
    check('orders_money', sql`${t.subtotalKobo} >= 0 and ${t.discountKobo} >= 0 and ${t.deliveryFeeKobo} >= 0 and ${t.totalKobo} >= 0`),
])

export const orderItems = pgTable('order_items', {
    id: id(),
    orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id').notNull().references(() => productVariants.id),
    productId: uuid('product_id').notNull().references(() => products.id),
    productName: text('product_name').notNull(),
    variantName: text('variant_name'),
    sku: varchar('sku', { length: 64 }).notNull(),
    tracking: trackingMode('tracking').notNull().default('QUANTITY'),
    quantity: integer('quantity').notNull(),
    unitPriceKobo: money('unit_price_kobo').notNull(),
    lineTotalKobo: money('line_total_kobo').notNull(),
    unitCostKobo: money('unit_cost_kobo'), // set when stock is issued
    returnedQty: integer('returned_qty').notNull().default(0),
}, (t) => [index('order_items_order_idx').on(t.orderId), index('order_items_variant_idx').on(t.variantId), check('oi_qty', sql`${t.quantity} > 0 and ${t.returnedQty} >= 0 and ${t.returnedQty} <= ${t.quantity}`)])

export const orderEvents = pgTable('order_events', {
    id: id(),
    orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 30 }).notNull(), // STATUS | NOTE | PAYMENT | RECEIPT | SYSTEM
    fromStatus: varchar('from_status', { length: 30 }),
    toStatus: varchar('to_status', { length: 30 }),
    note: text('note'),
    isInternal: boolean('is_internal').notNull().default(true),
    actorId: uuid('actor_id'),
    createdAt: createdAt(),
}, (t) => [index('order_events_order_idx').on(t.orderId, t.createdAt)])

export const paymentReceipts = pgTable('payment_receipts', {
    id: id(),
    orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    mimeType: varchar('mime_type', { length: 60 }),
    sizeBytes: integer('size_bytes'),
    senderName: text('sender_name'),
    status: receiptStatus('status').notNull().default('PENDING'),
    reviewedById: uuid('reviewed_by_id'),
    reviewedAt: ts('reviewed_at'),
    reviewNote: text('review_note'),
    createdAt: createdAt(),
}, (t) => [index('receipts_order_idx').on(t.orderId), index('receipts_status_idx').on(t.status)])

export const payments = pgTable('payments', {
    id: id(),
    orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
    method: paymentMethod('method').notNull(),
    amountKobo: money('amount_kobo').notNull(),
    reference: text('reference'),
    receiptId: uuid('receipt_id'),
    note: text('note'),
    confirmedById: uuid('confirmed_by_id'),
    confirmedAt: ts('confirmed_at').notNull().defaultNow(),
    createdAt: createdAt(),
}, (t) => [index('payments_order_idx').on(t.orderId), index('payments_confirmed_idx').on(t.confirmedAt), check('payments_amount', sql`${t.amountKobo} > 0`)])

export const refunds = pgTable('refunds', {
    id: id(),
    orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
    amountKobo: money('amount_kobo').notNull(),
    reason: text('reason').notNull(),
    method: text('method'),
    reference: text('reference'),
    createdById: uuid('created_by_id'),
    createdAt: createdAt(),
}, (t) => [index('refunds_order_idx').on(t.orderId), index('refunds_date_idx').on(t.createdAt), check('refunds_amount', sql`${t.amountKobo} > 0`)])

export const returns = pgTable('returns', {
    id: id(),
    orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
    orderItemId: uuid('order_item_id').notNull().references(() => orderItems.id),
    quantity: integer('quantity').notNull(),
    serialUnitId: uuid('serial_unit_id'),
    condition: varchar('condition', { length: 10 }).notNull(), // RESTOCK | DAMAGED
    reason: text('reason'),
    createdById: uuid('created_by_id'),
    createdAt: createdAt(),
}, (t) => [check('returns_qty', sql`${t.quantity} > 0`), check('returns_condition', sql`${t.condition} in ('RESTOCK','DAMAGED')`)])

export const reviews = pgTable('reviews', {
    id: id(),
    productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    rating: integer('rating').notNull(),
    title: text('title'),
    body: text('body'),
    status: reviewStatus('status').notNull().default('PENDING'),
    createdAt: createdAt(),
}, (t) => [
    index('reviews_product_idx').on(t.productId, t.status),
    uniqueIndex('reviews_order_product_uq').on(t.orderId, t.productId),
    check('reviews_rating', sql`${t.rating} between 1 and 5`),
])

// ---------- finance ----------
export const expenseCategories = pgTable('expense_categories', {
    id: id(),
    name: text('name').notNull().unique(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
})

export const expenses = pgTable('expenses', {
    id: id(),
    categoryId: uuid('category_id').notNull().references(() => expenseCategories.id),
    amountKobo: money('amount_kobo').notNull(),
    description: text('description').notNull(),
    paidAt: date('paid_at').notNull(),
    method: text('method'),
    reference: text('reference'),
    receiptUrl: text('receipt_url'),
    recordedById: uuid('recorded_by_id'),
    createdAt: createdAt(),
}, (t) => [index('expenses_paid_idx').on(t.paidAt), check('expenses_amount', sql`${t.amountKobo} > 0`)])

// ---------- system ----------
export const settings = pgTable('settings', {
    key: varchar('key', { length: 60 }).primaryKey(),
    value: jsonb('value').notNull(),
    updatedAt: updatedAt(),
})

export const notifications = pgTable('notifications', {
    id: id(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }), // null = all staff with permission
    permission: varchar('permission', { length: 60 }), // who should see a broadcast
    type: varchar('type', { length: 40 }).notNull(),
    title: text('title').notNull(),
    body: text('body'),
    link: text('link'),
    readAt: ts('read_at'),
    createdAt: createdAt(),
}, (t) => [index('notifications_created_idx').on(t.createdAt)])

export const notificationReads = pgTable('notification_reads', {
    notificationId: uuid('notification_id').notNull().references(() => notifications.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    readAt: ts('read_at').notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.notificationId, t.userId] })])

export const emailLog = pgTable('email_log', {
    id: id(),
    to: varchar('to', { length: 255 }).notNull(),
    subject: text('subject').notNull(),
    template: varchar('template', { length: 40 }),
    status: varchar('status', { length: 30 }).notNull(), // SENT | FAILED | SKIPPED_NO_PROVIDER
    error: text('error'),
    createdAt: createdAt(),
})

export const auditLogs = pgTable('audit_logs', {
    id: id(),
    actorId: uuid('actor_id'),
    actorName: text('actor_name'),
    action: varchar('action', { length: 60 }).notNull(),
    entityType: varchar('entity_type', { length: 40 }),
    entityId: text('entity_id'),
    data: jsonb('data'),
    ip: varchar('ip', { length: 64 }),
    createdAt: createdAt(),
}, (t) => [index('audit_entity_idx').on(t.entityType, t.entityId), index('audit_actor_idx').on(t.actorId, t.createdAt), index('audit_created_idx').on(t.createdAt)])

export const counters = pgTable('counters', {
    key: varchar('key', { length: 20 }).notNull(),
    year: integer('year').notNull(),
    value: integer('value').notNull().default(0),
}, (t) => [primaryKey({ columns: [t.key, t.year] })])

export const subscribers = pgTable('subscribers', {
    id: id(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    createdAt: createdAt(),
})

export const rateLimits = pgTable('rate_limits', {
    key: varchar('key', { length: 200 }).primaryKey(),
    count: integer('count').notNull().default(0),
    windowStart: ts('window_start').notNull().defaultNow(),
})
