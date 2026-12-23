import Link from 'next/link'
import { PageHeader, Table, Td, Pagination, FilterBar, input, fmtDate } from '@/components/admin/ui'
import { requireStaffPage } from '@/lib/server/admin-page'
import { listCustomers } from '@/lib/server/services/admin'
import { naira } from '@/lib/money'
import { stateName } from '@/lib/ng'

export const metadata = { title: 'Customers' }
export default async function CustomersPage({ searchParams }) {
    await requireStaffPage('customers.view')
    const sp = await searchParams
    const data = await listCustomers({ q: sp.q, sort: sp.sort, page: Number(sp.page) || 1 })
    return (
        <div>
            <PageHeader title="Customers" subtitle={`${data.total} customer(s) — created automatically from orders (by phone number)`} />
            <FilterBar action="/admin/customers">
                <input name="q" defaultValue={sp.q} placeholder="Name, phone or email" className={`${input} w-64`} />
                <select name="sort" defaultValue={sp.sort || 'recent'} className={`${input} w-44`}><option value="recent">Most recent order</option><option value="spend">Highest lifetime spend</option><option value="orders">Most orders</option></select>
            </FilterBar>
            <Table head={['Customer', 'Phone', 'Location', 'Orders', 'Lifetime spend', 'Last order']} empty="No customers yet">
                {data.items.map((c) => <tr key={c.id} className="hover:bg-slate-50"><Td><Link href={`/admin/customers/${c.id}`} className="font-medium text-blue-700">{c.name}</Link>{c.email && <span className="block text-xs text-slate-500">{c.email}</span>}</Td><Td>{c.phone}</Td><Td className="text-xs">{[c.city, stateName(c.state)].filter(Boolean).join(', ') || '—'}</Td><Td>{c.order_count}</Td><Td className="font-medium">{naira(c.lifetime_kobo)}</Td><Td className="text-xs text-slate-500">{fmtDate(c.last_order_at)}</Td></tr>)}
            </Table>
            <Pagination page={data.page} pages={data.pages} basePath="/admin/customers" params={{ q: sp.q, sort: sp.sort }} />
        </div>
    )
}
