import 'server-only'
import { eq, sql } from 'drizzle-orm'
import { db, schema } from '../db'
import { audit } from '../audit'
import { notFound } from '../errors'

const { expenses, expenseCategories } = schema
const TZ = 'Africa/Lagos'
const PAID = sql`('PAID','PARTIALLY_REFUNDED','REFUNDED')`

/** Resolve a {from,to} date range (inclusive, YYYY-MM-DD, Lagos time) and the equal-length previous period. */
export function resolveRange({ from, to, preset } = {}) {
    const today = new Date(new Date().toLocaleString('en-US', { timeZone: TZ }))
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
    let start, end = today
    if (from && to) { start = new Date(from + 'T00:00:00'); end = new Date(to + 'T00:00:00') }
    else switch (preset || '30d') {
        case 'today': start = today; break
        case '7d': start = add(today, -6); break
        case 'month': start = new Date(today.getFullYear(), today.getMonth(), 1); break
        case 'year': start = new Date(today.getFullYear(), 0, 1); break
        case '90d': start = add(today, -89); break
        case '12m': start = add(today, -364); break // rolling 12 months (differs from 'This year')
        default: start = add(today, -29)
    }
    if (start > end) [start, end] = [end, start]
    const days = Math.round((end - start) / 864e5) + 1
    return { from: iso(start), to: iso(end), days, prevFrom: iso(add(start, -days)), prevTo: iso(add(start, -1)) }
}

const inRange = (col, from, to) => sql`(${col} at time zone ${TZ})::date between ${from}::date and ${to}::date`

/**
 * Accounting rules (documented in ARCHITECTURE.md):
 *  - Revenue = product line totals of orders whose payment is confirmed, dated by paid_at.
 *  - Net sales = revenue − discounts − refunds (refunds dated by refund date).
 *  - COGS = unit cost captured at stock issue (or current avg cost if not yet issued) × (qty − restocked returns).
 *  - Gross profit = net sales − COGS; Net profit = gross profit + delivery fees collected − operating expenses.
 */
export async function profitAndLoss(from, to) {
    const [sales, refundsRes, exp, restock] = await Promise.all([
        db.execute(sql`select coalesce(sum(o.subtotal_kobo),0) as revenue, coalesce(sum(o.discount_kobo),0) as discounts,
                coalesce(sum(o.delivery_fee_kobo),0) as delivery, count(*)::int as orders,
                coalesce(sum((select sum(coalesce(i.unit_cost_kobo, v.cost_kobo) * i.quantity) from order_items i join product_variants v on v.id = i.variant_id where i.order_id = o.id)),0) as cogs
            from orders o where o.payment_status in ${PAID} and ${inRange(sql`o.paid_at`, from, to)}`),
        db.execute(sql`select coalesce(sum(amount_kobo),0) as refunds from refunds where ${inRange(sql`created_at`, from, to)}`),
        db.execute(sql`select coalesce(sum(amount_kobo),0) as total from expenses where paid_at between ${from}::date and ${to}::date`),
        // Restocked returns put cost back into inventory, so they reduce COGS in the period they come back.
        db.execute(sql`select coalesce(sum(m.quantity * m.unit_cost_kobo),0) as cost from stock_movements m
            where m.type = 'RETURN' and m.quantity > 0 and ${inRange(sql`m.created_at`, from, to)}`),
    ])
    const s = sales.rows[0]
    const revenue = Number(s.revenue), discounts = Number(s.discounts), refundsK = Number(refundsRes.rows[0].refunds)
    const cogs = Number(s.cogs) - Number(restock.rows[0].cost)
    const netSales = revenue - discounts - refundsK
    const grossProfit = netSales - cogs
    const delivery = Number(s.delivery)
    const opex = Number(exp.rows[0].total)
    return {
        from, to, orders: s.orders, revenueKobo: revenue, discountsKobo: discounts, refundsKobo: refundsK, netSalesKobo: netSales,
        cogsKobo: cogs, grossProfitKobo: grossProfit, grossMargin: netSales > 0 ? grossProfit / netSales : null,
        deliveryIncomeKobo: delivery, expensesKobo: opex, netProfitKobo: grossProfit + delivery - opex,
        averageOrderKobo: s.orders ? Math.round((revenue - discounts + delivery) / s.orders) : 0,
    }
}

export async function dashboard({ from, to, preset } = {}) {
    const r = resolveRange({ from, to, preset })
    const bucket = r.days <= 31 ? 'day' : r.days <= 120 ? 'week' : 'month'
    const [cur, prev, counts, series, byBrand, byCategory, top, methods, statuses, inv, low, customersRes, recent, expSeries] = await Promise.all([
        profitAndLoss(r.from, r.to),
        profitAndLoss(r.prevFrom, r.prevTo),
        db.execute(sql`select count(*) filter (where status = 'PENDING' and payment_status in ('UNPAID','AWAITING_CONFIRMATION'))::int as awaiting_payment,
                count(*) filter (where payment_status = 'AWAITING_CONFIRMATION')::int as receipts_to_check,
                count(*) filter (where status in ('CONFIRMED','PROCESSING','READY_FOR_DISPATCH','SHIPPED'))::int as to_fulfil,
                count(*) filter (where status = 'DELIVERED' and ${inRange(sql`delivered_at`, r.from, r.to)})::int as completed,
                count(*) filter (where ${inRange(sql`placed_at`, r.from, r.to)})::int as placed,
                count(*) filter (where status = 'CANCELLED' and ${inRange(sql`placed_at`, r.from, r.to)})::int as cancelled
            from orders`),
        db.execute(sql`select to_char(date_trunc(${bucket}, o.paid_at at time zone ${TZ}), 'YYYY-MM-DD') as period,
                sum(o.subtotal_kobo - o.discount_kobo) as sales, count(*)::int as orders,
                sum(o.subtotal_kobo - o.discount_kobo - (select coalesce(sum(coalesce(i.unit_cost_kobo, v.cost_kobo) * i.quantity),0) from order_items i join product_variants v on v.id = i.variant_id where i.order_id = o.id)) as profit
            from orders o where o.payment_status in ${PAID} and ${inRange(sql`o.paid_at`, r.from, r.to)} group by 1 order by 1`),
        db.execute(sql`select coalesce(b.name, 'Unbranded') as name, sum(i.line_total_kobo) as sales, sum(i.quantity)::int as qty
            from order_items i join orders o on o.id = i.order_id join products p on p.id = i.product_id left join brands b on b.id = p.brand_id
            where o.payment_status in ${PAID} and ${inRange(sql`o.paid_at`, r.from, r.to)} group by 1 order by sales desc limit 8`),
        db.execute(sql`select coalesce(c.name, 'Uncategorised') as name, sum(i.line_total_kobo) as sales, sum(i.quantity)::int as qty
            from order_items i join orders o on o.id = i.order_id join products p on p.id = i.product_id left join categories c on c.id = p.category_id
            where o.payment_status in ${PAID} and ${inRange(sql`o.paid_at`, r.from, r.to)} group by 1 order by sales desc limit 8`),
        db.execute(sql`select i.product_id, i.product_name as name, sum(i.quantity)::int as qty, sum(i.line_total_kobo) as sales
            from order_items i join orders o on o.id = i.order_id
            where o.payment_status in ${PAID} and ${inRange(sql`o.paid_at`, r.from, r.to)} group by 1, 2 order by qty desc, sales desc limit 10`),
        db.execute(sql`select p.method as name, sum(p.amount_kobo) as amount, count(*)::int as n from payments p
            where ${inRange(sql`p.confirmed_at`, r.from, r.to)} group by 1 order by amount desc`),
        db.execute(sql`select status as name, count(*)::int as n from orders where ${inRange(sql`placed_at`, r.from, r.to)} group by 1 order by n desc`),
        db.execute(sql`select coalesce(sum(v.on_hand * v.cost_kobo),0) as cost_value, coalesce(sum(v.on_hand * v.price_kobo),0) as retail_value,
                coalesce(sum(v.on_hand),0)::int as units,
                count(*) filter (where v.on_hand - v.reserved <= 0)::int as out_of_stock,
                count(*) filter (where v.on_hand - v.reserved > 0 and v.on_hand - v.reserved <= v.low_stock_threshold)::int as low_stock
            from product_variants v join products p on p.id = v.product_id where v.is_active and p.status <> 'ARCHIVED'`),
        db.execute(sql`select v.id, v.sku, v.name as variant_name, p.name as product_name, greatest(v.on_hand - v.reserved, 0)::int as available, v.low_stock_threshold
            from product_variants v join products p on p.id = v.product_id
            where v.is_active and p.status = 'PUBLISHED' and v.on_hand - v.reserved <= v.low_stock_threshold order by available asc, p.name limit 8`),
        db.execute(sql`select count(*)::int as total, count(*) filter (where ${inRange(sql`created_at`, r.from, r.to)})::int as new_in_range from customers where phone <> '00000000000'`),
        db.execute(sql`select id, number, customer_name, total_kobo, status, payment_status, placed_at, channel from orders order by placed_at desc limit 8`),
        db.execute(sql`select to_char(date_trunc(${bucket}, paid_at::timestamp), 'YYYY-MM-DD') as period, sum(amount_kobo) as expenses
            from expenses where paid_at between ${r.from}::date and ${r.to}::date group by 1 order by 1`),
    ])
    const expMap = Object.fromEntries(expSeries.rows.map((e) => [e.period, Number(e.expenses)]))
    return {
        range: { ...r, bucket }, current: cur, previous: prev, counts: counts.rows[0],
        series: fillSeries(series.rows, r, bucket).map((p) => ({ ...p, expenses: expMap[p.period] || 0 })),
        byBrand: byBrand.rows, byCategory: byCategory.rows, topProducts: top.rows, paymentMethods: methods.rows, orderStatuses: statuses.rows,
        inventory: inv.rows[0], lowStock: low.rows, customers: customersRes.rows[0], recentOrders: recent.rows,
    }
}

function fillSeries(rows, r, bucket) {
    const map = Object.fromEntries(rows.map((x) => [x.period, x]))
    const out = []
    const d = new Date(r.from + 'T00:00:00'), end = new Date(r.to + 'T00:00:00')
    if (bucket === 'week') { const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day) }
    if (bucket === 'month') d.setDate(1)
    while (d <= end) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        const x = map[key]
        out.push({ period: key, sales: Number(x?.sales || 0), profit: Number(x?.profit || 0), orders: x?.orders || 0 })
        if (bucket === 'day') d.setDate(d.getDate() + 1)
        else if (bucket === 'week') d.setDate(d.getDate() + 7)
        else d.setMonth(d.getMonth() + 1)
    }
    return out
}

/** Line-level sales report for export. */
export async function salesReport(from, to) {
    const r = await db.execute(sql`select o.number, (o.paid_at at time zone ${TZ}) as paid_at, o.channel, o.payment_method, o.customer_name, o.customer_phone,
            i.product_name, i.variant_name, i.sku, i.quantity, i.unit_price_kobo, i.line_total_kobo,
            coalesce(i.unit_cost_kobo, v.cost_kobo) as unit_cost_kobo, i.returned_qty,
            (select string_agg(coalesce(s.imei1, s.serial_number), ' ') from serial_units s where s.order_item_id = i.id) as imeis
        from order_items i join orders o on o.id = i.order_id join product_variants v on v.id = i.variant_id
        where o.payment_status in ${PAID} and ${inRange(sql`o.paid_at`, from, to)} order by o.paid_at, o.number`)
    return r.rows
}

export async function productPerformance(from, to) {
    const r = await db.execute(sql`select i.product_id, i.product_name, sum(i.quantity)::int as qty, sum(i.line_total_kobo) as revenue,
            sum(coalesce(i.unit_cost_kobo, v.cost_kobo) * i.quantity) as cost, sum(i.returned_qty)::int as returned
        from order_items i join orders o on o.id = i.order_id join product_variants v on v.id = i.variant_id
        where o.payment_status in ${PAID} and ${inRange(sql`o.paid_at`, from, to)} group by 1, 2 order by revenue desc`)
    return r.rows.map((x) => ({ ...x, profit: Number(x.revenue) - Number(x.cost) }))
}

export async function expensesByCategory(from, to) {
    const r = await db.execute(sql`select c.name, sum(e.amount_kobo) as total, count(*)::int as n from expenses e join expense_categories c on c.id = e.category_id
        where e.paid_at between ${from}::date and ${to}::date group by 1 order by total desc`)
    return r.rows
}

// ------------------------------------------------------------------ expenses

export async function listExpenses({ from, to, categoryId, page = 1, perPage = 50 }) {
    const where = [sql`true`]
    if (from) where.push(sql`e.paid_at >= ${from}::date`)
    if (to) where.push(sql`e.paid_at <= ${to}::date`)
    if (categoryId) where.push(sql`e.category_id = ${categoryId}`)
    const w = sql.join(where, sql` and `)
    const [rows, sum] = await Promise.all([
        db.execute(sql`select e.*, c.name as category, u.name as recorded_by from expenses e join expense_categories c on c.id = e.category_id
            left join users u on u.id = e.recorded_by_id where ${w} order by e.paid_at desc, e.created_at desc limit ${perPage} offset ${(page - 1) * perPage}`),
        db.execute(sql`select count(*)::int as n, coalesce(sum(amount_kobo),0) as total from expenses e where ${w}`),
    ])
    return { items: rows.rows, total: sum.rows[0].n, sumKobo: Number(sum.rows[0].total), page, perPage, pages: Math.max(1, Math.ceil(sum.rows[0].n / perPage)) }
}
export async function saveExpense(input, actor, id) {
    const r = id ? await db.update(expenses).set(input).where(eq(expenses.id, id)).returning()
        : await db.insert(expenses).values({ ...input, recordedById: actor?.id }).returning()
    if (!r[0]) throw notFound('Expense')
    await audit({ actor, action: id ? 'expense.update' : 'expense.create', entityType: 'expense', entityId: r[0].id, data: { amountKobo: input.amountKobo, description: input.description } })
    return r[0]
}
export async function deleteExpense(id, actor) {
    const r = await db.delete(expenses).where(eq(expenses.id, id)).returning()
    if (!r[0]) throw notFound('Expense')
    await audit({ actor, action: 'expense.delete', entityType: 'expense', entityId: id, data: { amountKobo: r[0].amountKobo, description: r[0].description } })
}
export async function listExpenseCategories() {
    return db.select().from(expenseCategories).orderBy(expenseCategories.name)
}
export async function saveExpenseCategory(input, actor, id) {
    const r = id ? await db.update(expenseCategories).set(input).where(eq(expenseCategories.id, id)).returning() : await db.insert(expenseCategories).values(input).returning()
    await audit({ actor, action: 'expense_category.save', entityType: 'expense_category', entityId: r[0]?.id, data: input })
    return r[0]
}
