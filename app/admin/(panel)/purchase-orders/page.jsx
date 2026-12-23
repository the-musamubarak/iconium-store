import Link from 'next/link'
import { PageHeader, Table, Td, Badge, Pagination, btn, fmtDate } from '@/components/admin/ui'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { listPurchaseOrders } from '@/lib/server/services/purchasing'
import { naira } from '@/lib/money'

export const metadata = { title: 'Purchase orders' }

export default async function POList({ searchParams }) {
    const user = await requireStaffPage('suppliers.view')
    const sp = await searchParams
    const data = await listPurchaseOrders({ status: sp.status, page: Number(sp.page) || 1 })
    const tabs = [['', 'All'], ['DRAFT', 'Draft'], ['ORDERED', 'Ordered'], ['PARTIALLY_RECEIVED', 'Partly received'], ['RECEIVED', 'Received'], ['CANCELLED', 'Cancelled']]
    return (
        <div>
            <PageHeader title="Purchase orders" subtitle="Order stock from suppliers and receive it into inventory." actions={has(user, 'purchasing.manage') && <Link href="/admin/purchase-orders/new" className={btn.primary}>+ New purchase order</Link>} />
            <div className="flex flex-wrap gap-1 mb-4">{tabs.map(([v, l]) => <Link key={v} href={`/admin/purchase-orders${v ? `?status=${v}` : ''}`} className={`px-3 py-1.5 rounded-full text-xs border ${(sp.status || '') === v ? 'bg-slate-800 text-white border-slate-800' : 'bg-white border-slate-300 text-slate-600'}`}>{l}</Link>)}</div>
            <Table head={['PO', 'Supplier', 'Status', 'Received', 'Total', 'Created']} empty="No purchase orders yet">
                {data.items.map((p) => <tr key={p.id} className="hover:bg-slate-50"><Td><Link href={`/admin/purchase-orders/${p.id}`} className="font-medium text-blue-700">{p.number}</Link></Td><Td>{p.supplier_name}</Td><Td><Badge value={p.status} /></Td><Td>{p.qty_received}/{p.qty_ordered}</Td><Td>{naira(p.total_kobo)}</Td><Td className="text-xs text-slate-500">{fmtDate(p.created_at)}</Td></tr>)}
            </Table>
            <Pagination page={data.page} pages={data.pages} basePath="/admin/purchase-orders" params={{ status: sp.status }} />
        </div>
    )
}
