import Link from 'next/link'
import { Banknote, TrendingUp, ShoppingBag, Users, Receipt, Boxes, AlertTriangle, PackageX, Clock, Wallet, Percent, Truck } from 'lucide-react'
import { PageHeader, Card, Stat, Badge, Table, Td, fmtDateTime } from '@/components/admin/ui'
import { DashboardCharts, RangePicker } from '@/components/admin/DashboardCharts'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { dashboard } from '@/lib/server/services/finance'
import { releaseExpiredReservations } from '@/lib/server/services/orders'
import { stripFinance } from '@/lib/server/admin-schemas'
import { naira } from '@/lib/money'

export const metadata = { title: 'Dashboard' }
const pct = (a, b) => (b ? ((a - b) / Math.abs(b)) * 100 : null)

export default async function Dashboard({ searchParams }) {
    const user = await requireStaffPage('dashboard.view')
    const sp = await searchParams
    await releaseExpiredReservations().catch(() => {})
    const d = await dashboard({ from: sp.from, to: sp.to, preset: sp.preset || '30d' })
    const fin = has(user, 'finance.view')
    if (!fin) stripFinance(d)
    const c = d.current, p = d.previous
    return (
        <div className="space-y-6">
            <PageHeader title={`Welcome back, ${user.name.split(' ')[0]}`} subtitle={`${d.range.from} → ${d.range.to} · compared with the previous ${d.range.days} days`} actions={<RangePicker preset={sp.preset || (sp.from ? '' : '30d')} from={d.range.from} to={d.range.to} />} />
            {sp.denied && <p className="text-sm bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-3">You don't have permission to open that page.</p>}
            {(d.counts.receipts_to_check > 0 || d.counts.to_fulfil > 0) && (
                <div className="grid sm:grid-cols-3 gap-3">
                    <Link href="/admin/orders?paymentStatus=AWAITING_CONFIRMATION" className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4"><Receipt className="text-amber-700" /><div><p className="font-semibold text-amber-900">{d.counts.receipts_to_check} receipt(s) to check</p><p className="text-xs text-amber-800">Verify in your bank app, then confirm</p></div></Link>
                    <Link href="/admin/orders?status=CONFIRMED" className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4"><Truck className="text-blue-700" /><div><p className="font-semibold text-blue-900">{d.counts.to_fulfil} order(s) to fulfil</p><p className="text-xs text-blue-800">Paid and waiting for dispatch</p></div></Link>
                    <Link href="/admin/orders?status=PENDING" className="flex items-center gap-3 bg-slate-100 border border-slate-200 rounded-xl p-4"><Clock className="text-slate-600" /><div><p className="font-semibold text-slate-800">{d.counts.awaiting_payment} awaiting payment</p><p className="text-xs text-slate-600">Stock is reserved for these</p></div></Link>
                </div>
            )}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <Stat icon={Banknote} tone="green" label="Total revenue (gross sales)" value={naira(c.revenueKobo)} trend={pct(c.revenueKobo, p.revenueKobo)} sub="vs previous" />
                <Stat icon={Percent} tone="blue" label="Net sales" value={naira(c.netSalesKobo)} sub={`after ${naira(c.discountsKobo)} discounts & ${naira(c.refundsKobo)} refunds`} />
                {fin && <Stat icon={TrendingUp} tone="violet" label="Gross profit" value={naira(c.grossProfitKobo)} trend={pct(c.grossProfitKobo, p.grossProfitKobo)} sub={c.grossMargin != null ? `${(c.grossMargin * 100).toFixed(1)}% margin` : ''} />}
                {fin && <Stat icon={Wallet} tone={c.netProfitKobo >= 0 ? 'green' : 'red'} label="Net profit" value={naira(c.netProfitKobo)} trend={pct(c.netProfitKobo, p.netProfitKobo)} sub={`after ${naira(c.expensesKobo)} expenses`} />}
                <Stat icon={ShoppingBag} label="Paid orders" value={c.orders} trend={pct(c.orders, p.orders)} sub={`${d.counts.placed} placed · ${d.counts.cancelled} cancelled`} />
                <Stat icon={Receipt} label="Average order value" value={naira(c.averageOrderKobo)} trend={pct(c.averageOrderKobo, p.averageOrderKobo)} />
                <Stat icon={Users} tone="blue" label="Customers" value={d.customers.total} sub={`${d.customers.new_in_range} new in range`} />
                <Stat icon={Boxes} tone="amber" label={fin ? 'Inventory value (cost)' : 'Inventory value (retail)'} value={naira(fin ? d.inventory.cost_value : d.inventory.retail_value)} sub={`${d.inventory.units} units in stock`} />
                <Stat icon={AlertTriangle} tone="amber" label="Low-stock items" value={d.inventory.low_stock} />
                <Stat icon={PackageX} tone="red" label="Out of stock" value={d.inventory.out_of_stock} />
                <Stat icon={Truck} label="Completed (delivered)" value={d.counts.completed} />
                <Stat icon={Clock} label="Pending orders" value={d.counts.awaiting_payment + d.counts.to_fulfil} sub="awaiting payment or fulfilment" />
            </div>
            <DashboardCharts data={d} showProfit={fin} />
            <div className="grid xl:grid-cols-2 gap-6">
                <Card title="Recent orders" actions={<Link href="/admin/orders" className="text-xs text-blue-700">View all</Link>} pad={false}>
                    <Table head={['Order', 'Customer', 'Total', 'Status', 'Placed']}>
                        {d.recentOrders.map((o) => (
                            <tr key={o.id}><Td><Link href={`/admin/orders/${o.id}`} className="font-medium text-blue-700">{o.number}</Link></Td><Td>{o.customer_name}</Td><Td>{naira(o.total_kobo)}</Td>
                                <Td><div className="flex gap-1 flex-wrap"><Badge value={o.status} /><Badge value={o.payment_status} /></div></Td><Td className="text-xs text-slate-500">{fmtDateTime(o.placed_at)}</Td></tr>
                        ))}
                    </Table>
                </Card>
                <div className="space-y-6">
                    <Card title="Best-selling products" pad={false}>
                        <Table head={['Product', 'Qty', 'Sales']} empty="No sales in this period">
                            {d.topProducts.map((t) => <tr key={t.product_id}><Td>{t.name}</Td><Td>{t.qty}</Td><Td>{naira(t.sales)}</Td></tr>)}
                        </Table>
                    </Card>
                    <Card title="Low stock" actions={<Link href="/admin/inventory?filter=low" className="text-xs text-blue-700">Inventory</Link>} pad={false}>
                        <Table head={['Item', 'SKU', 'Available']} empty="Stock levels look healthy">
                            {d.lowStock.map((v) => <tr key={v.id}><Td>{v.product_name} <span className="text-slate-400">· {v.variant_name}</span></Td><Td className="font-mono text-xs">{v.sku}</Td><Td><span className={v.available <= 0 ? 'text-red-600 font-medium' : 'text-amber-700'}>{v.available}</span></Td></tr>)}
                        </Table>
                    </Card>
                </div>
            </div>
        </div>
    )
}
