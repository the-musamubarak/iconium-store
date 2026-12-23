import Link from 'next/link'
import { PageHeader, Table, Td, Badge, Pagination, FilterBar, input, btn, fmtDateTime } from '@/components/admin/ui'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { adminListOrders, releaseExpiredReservations } from '@/lib/server/services/orders'
import { naira } from '@/lib/money'
import { stateName } from '@/lib/ng'

export const metadata = { title: 'Orders' }
const TABS = [['', 'All'], ['PENDING', 'Pending'], ['CONFIRMED', 'Confirmed'], ['PROCESSING', 'Processing'], ['READY_FOR_DISPATCH', 'Ready'], ['SHIPPED', 'Shipped'], ['DELIVERED', 'Delivered'], ['CANCELLED', 'Cancelled'], ['RETURNED', 'Returned'], ['REFUNDED', 'Refunded']]

export default async function OrdersPage({ searchParams }) {
    const user = await requireStaffPage('orders.view')
    const sp = await searchParams
    await releaseExpiredReservations().catch(() => {})
    const data = await adminListOrders({ ...sp, page: Number(sp.page) || 1 })
    const params = { q: sp.q, status: sp.status, paymentStatus: sp.paymentStatus, channel: sp.channel, from: sp.from, to: sp.to }
    return (
        <div>
            <PageHeader title="Orders" subtitle={`${data.total} order(s)`} actions={has(user, 'pos.sell') && <Link href="/admin/pos" className={btn.green}>+ New in-store sale</Link>} />
            <div className="flex flex-wrap gap-1 mb-4">
                {TABS.map(([v, l]) => <Link key={v} href={`/admin/orders${v ? `?status=${v}` : ''}`} className={`px-3 py-1.5 rounded-full text-xs border ${(sp.status || '') === v ? 'bg-slate-800 text-white border-slate-800' : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'}`}>{l}</Link>)}
            </div>
            <FilterBar action="/admin/orders">
                {sp.status && <input type="hidden" name="status" value={sp.status} />}
                <input name="q" defaultValue={sp.q} placeholder="Order no., name or phone" className={`${input} w-56`} />
                <select name="paymentStatus" defaultValue={sp.paymentStatus || ''} className={`${input} w-48`}><option value="">Any payment</option>{['UNPAID', 'AWAITING_CONFIRMATION', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ').toLowerCase()}</option>)}</select>
                <select name="channel" defaultValue={sp.channel || ''} className={`${input} w-36`}><option value="">Any channel</option>{['ONLINE', 'IN_STORE', 'PHONE', 'WHATSAPP'].map((s) => <option key={s} value={s}>{s.replace('_', ' ').toLowerCase()}</option>)}</select>
                <input type="date" name="from" defaultValue={sp.from} className={`${input} w-36`} aria-label="From" />
                <input type="date" name="to" defaultValue={sp.to} className={`${input} w-36`} aria-label="To" />
            </FilterBar>
            <Table head={['Order', 'Customer', 'Items', 'Total', 'Payment', 'Status', 'Channel', 'Placed']} empty="No orders match these filters">
                {data.items.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50">
                        <Td><Link href={`/admin/orders/${o.id}`} className="font-medium text-blue-700">{o.number}</Link>{o.pending_receipts > 0 && <span className="ml-2 text-[10px] bg-amber-500 text-white px-1.5 py-0.5 rounded-full">receipt</span>}</Td>
                        <Td><p>{o.customer_name}</p><p className="text-xs text-slate-500">{o.customer_phone !== '00000000000' ? o.customer_phone : 'walk-in'}{o.ship_state ? ` · ${stateName(o.ship_state)}` : o.delivery_method === 'PICKUP' ? ' · pickup' : ''}</p></Td>
                        <Td>{o.item_count}</Td>
                        <Td className="font-medium">{naira(o.total_kobo)}</Td>
                        <Td><Badge value={o.payment_status} /><p className="text-[11px] text-slate-500 mt-0.5">{o.payment_method.replace('_', ' ').toLowerCase()}</p></Td>
                        <Td><Badge value={o.status} /></Td>
                        <Td><Badge value={o.channel} /></Td>
                        <Td className="text-xs text-slate-500 whitespace-nowrap">{fmtDateTime(o.placed_at)}</Td>
                    </tr>
                ))}
            </Table>
            <Pagination page={data.page} pages={data.pages} basePath="/admin/orders" params={params} />
        </div>
    )
}
