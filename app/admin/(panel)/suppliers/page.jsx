import Link from 'next/link'
import { PageHeader, Table, Td, Badge, FilterBar, input } from '@/components/admin/ui'
import { FormModalButton } from '@/components/admin/client'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { listSuppliers } from '@/lib/server/services/purchasing'
import { supplierFields } from '@/lib/admin-fields'
import { naira } from '@/lib/money'

export const metadata = { title: 'Suppliers' }

export default async function SuppliersPage({ searchParams }) {
    const user = await requireStaffPage('suppliers.view')
    const sp = await searchParams
    const rows = await listSuppliers({ q: sp.q, includeInactive: sp.all === '1' })
    const total = rows.reduce((s, r) => s + Number(r.balance_kobo), 0)
    return (
        <div>
            <PageHeader title="Suppliers" subtitle={`We owe suppliers ${naira(total)} in total`} actions={has(user, 'suppliers.manage') && <FormModalButton label="+ Add supplier" title="New supplier" fields={supplierFields} path="admin/suppliers" wide />} />
            <FilterBar action="/admin/suppliers"><input name="q" defaultValue={sp.q} placeholder="Name or phone" className={`${input} w-56`} /><label className="text-xs flex items-center gap-1 text-slate-600"><input type="checkbox" name="all" value="1" defaultChecked={sp.all === '1'} /> Include inactive</label></FilterBar>
            <Table head={['Supplier', 'Contact', 'Purchase orders', 'Balance owed', 'Status']} empty="No suppliers yet">
                {rows.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                        <Td><Link href={`/admin/suppliers/${s.id}`} className="font-medium text-blue-700">{s.name}</Link></Td>
                        <Td className="text-xs">{s.contact_name}<span className="block text-slate-500">{s.phone}</span></Td>
                        <Td>{s.po_count}</Td>
                        <Td className={Number(s.balance_kobo) > 0 ? 'font-medium text-amber-700' : 'text-slate-500'}>{naira(s.balance_kobo)}</Td>
                        <Td><Badge value={s.is_active ? 'ACTIVE' : 'DEACTIVATED'} /></Td>
                    </tr>
                ))}
            </Table>
        </div>
    )
}
