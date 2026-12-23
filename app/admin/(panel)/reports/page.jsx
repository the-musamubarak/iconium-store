import { Download } from 'lucide-react'
import { PageHeader, Card, Table, Td, btn } from '@/components/admin/ui'
import { RangePicker } from '@/components/admin/DashboardCharts'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { profitAndLoss, productPerformance, expensesByCategory, resolveRange } from '@/lib/server/services/finance'
import { naira } from '@/lib/money'

export const metadata = { title: 'Reports' }
export default async function ReportsPage({ searchParams }) {
    const user = await requireStaffPage('reports.view')
    const sp = await searchParams
    const r = resolveRange({ from: sp.from, to: sp.to, preset: sp.preset || 'month' })
    const fin = has(user, 'finance.view')
    const [pnl, products, exp] = await Promise.all([profitAndLoss(r.from, r.to), productPerformance(r.from, r.to), fin ? expensesByCategory(r.from, r.to) : []])
    const Row = ({ label, value, bold, neg, indent }) => <div className={`flex justify-between py-2 border-b border-slate-100 ${bold ? 'font-semibold text-slate-900' : ''}`}><span className={indent ? 'pl-4 text-slate-600' : ''}>{label}</span><span className={neg ? 'text-red-600' : ''}>{neg ? `(${naira(value)})` : naira(value)}</span></div>
    return (
        <div className="space-y-6">
            <PageHeader title="Reports" subtitle={`${r.from} → ${r.to}`} actions={<><RangePicker preset={sp.preset || (sp.from ? '' : 'month')} from={r.from} to={r.to} /><a href={`/api/v1/admin/reports/sales-csv?from=${r.from}&to=${r.to}`} className={btn.ghost}><Download size={15} /> Sales CSV</a></>} />
            <div className="grid lg:grid-cols-2 gap-6">
                <Card title="Profit & loss">
                    <div className="text-sm">
                        <Row label="Revenue (gross product sales)" value={pnl.revenueKobo} />
                        <Row label="Less: discounts" value={pnl.discountsKobo} neg indent />
                        <Row label="Less: refunds" value={pnl.refundsKobo} neg indent />
                        <Row label="Net sales" value={pnl.netSalesKobo} bold />
                        {fin ? (<>
                            <Row label="Less: cost of goods sold" value={pnl.cogsKobo} neg indent />
                            <Row label={`Gross profit${pnl.grossMargin != null ? ` (${(pnl.grossMargin * 100).toFixed(1)}% margin)` : ''}`} value={pnl.grossProfitKobo} bold />
                            <Row label="Add: delivery fees collected" value={pnl.deliveryIncomeKobo} indent />
                            <Row label="Less: operating expenses" value={pnl.expensesKobo} neg indent />
                            <div className={`flex justify-between py-3 text-base font-semibold ${pnl.netProfitKobo >= 0 ? 'text-green-700' : 'text-red-600'}`}><span>Net profit</span><span>{naira(pnl.netProfitKobo)}</span></div>
                        </>) : <p className="text-xs text-slate-500 pt-3">Cost and profit figures need the finance permission.</p>}
                        <p className="text-xs text-slate-500 mt-2">{pnl.orders} paid order(s) · average {naira(pnl.averageOrderKobo)}. Revenue is counted when payment is confirmed; COGS uses the unit cost recorded when stock was issued.</p>
                    </div>
                </Card>
                {fin && <Card title="Expenses by category" pad={false}><Table head={['Category', 'Entries', 'Total']} empty="No expenses in this period">{exp.map((e) => <tr key={e.name}><Td>{e.name}</Td><Td>{e.n}</Td><Td>{naira(e.total)}</Td></tr>)}</Table></Card>}
            </div>
            <Card title="Product performance" pad={false}>
                <Table head={['Product', 'Units sold', 'Returned', 'Revenue', ...(fin ? ['Cost', 'Profit', 'Margin'] : [])]} empty="No sales in this period">
                    {products.map((p) => <tr key={p.product_id}><Td>{p.product_name}</Td><Td>{p.qty}</Td><Td>{p.returned || ''}</Td><Td>{naira(p.revenue)}</Td>{fin && <><Td className="text-slate-500">{naira(p.cost)}</Td><Td className={p.profit >= 0 ? 'text-green-700' : 'text-red-600'}>{naira(p.profit)}</Td><Td>{Number(p.revenue) ? `${((p.profit / Number(p.revenue)) * 100).toFixed(1)}%` : '—'}</Td></>}</tr>)}
                </Table>
            </Card>
        </div>
    )
}
