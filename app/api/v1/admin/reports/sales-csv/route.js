import { requireUser } from '@/lib/server/auth'
import { toErrorResponse } from '@/lib/server/errors'
import { resolveRange, salesReport } from '@/lib/server/services/finance'

const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
const n = (k) => (k == null ? '' : (Number(k) / 100).toFixed(2))

/** GET /api/v1/admin/reports/sales-csv?from=YYYY-MM-DD&to=YYYY-MM-DD -> CSV download */
export async function GET(req) {
    try {
        const user = await requireUser('reports.view')
        const fin = user.permissions.includes('finance.view')
        const q = Object.fromEntries(new URL(req.url).searchParams)
        const r = resolveRange(q)
        const rows = await salesReport(r.from, r.to)
        const head = ['Order', 'Paid at', 'Channel', 'Payment', 'Customer', 'Phone', 'Product', 'Variant', 'SKU', 'Qty', 'Unit price (NGN)', 'Line total (NGN)', ...(fin ? ['Unit cost (NGN)', 'Line profit (NGN)'] : []), 'Returned', 'IMEI/Serial']
        const lines = rows.map((x) => [x.number, new Date(x.paid_at).toISOString().slice(0, 16).replace('T', ' '), x.channel, x.payment_method, x.customer_name, x.customer_phone,
            x.product_name, x.variant_name, x.sku, x.quantity, n(x.unit_price_kobo), n(x.line_total_kobo),
            ...(fin ? [n(x.unit_cost_kobo), n(Number(x.line_total_kobo) - Number(x.unit_cost_kobo) * x.quantity)] : []), x.returned_qty, x.imeis].map(esc).join(','))
        return new Response('\uFEFF' + [head.join(','), ...lines].join('\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="iconium-sales-${r.from}-to-${r.to}.csv"` } })
    } catch (e) { return toErrorResponse(e) }
}
