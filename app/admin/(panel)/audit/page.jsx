import { PageHeader, Table, Td, Pagination, FilterBar, input, fmtDateTime } from '@/components/admin/ui'
import { requireStaffPage } from '@/lib/server/admin-page'
import { listAudit } from '@/lib/server/services/admin'

export const metadata = { title: 'Audit log' }
export default async function AuditPage({ searchParams }) {
    await requireStaffPage('audit.view')
    const sp = await searchParams
    const data = await listAudit({ q: sp.q, entityType: sp.entityType, page: Number(sp.page) || 1 })
    return (
        <div>
            <PageHeader title="Audit log" subtitle="Append-only record of staff actions. Entries can't be edited or deleted, even directly in the database." />
            <FilterBar action="/admin/audit">
                <input name="q" defaultValue={sp.q} placeholder="Search action, record or details" className={`${input} w-64`} />
                <select name="entityType" defaultValue={sp.entityType || ''} className={`${input} w-44`}><option value="">All records</option>{['order', 'product', 'variant', 'serial_unit', 'user', 'settings', 'expense', 'supplier', 'purchase_order', 'coupon', 'role'].map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}</select>
            </FilterBar>
            <Table head={['When', 'Who', 'Action', 'Record', 'Details']}>
                {data.items.map((a) => (
                    <tr key={a.id}><Td className="text-xs whitespace-nowrap text-slate-500">{fmtDateTime(a.created_at)}</Td><Td>{a.actor}</Td><Td className="font-mono text-xs">{a.action}</Td><Td className="text-xs">{a.entity_type}<span className="block text-slate-400 font-mono truncate max-w-40">{a.entity_id}</span></Td>
                        <Td className="text-xs text-slate-600 max-w-md"><code className="break-all">{a.data ? JSON.stringify(a.data).slice(0, 220) : ''}</code></Td></tr>
                ))}
            </Table>
            <Pagination page={data.page} pages={data.pages} basePath="/admin/audit" params={{ q: sp.q, entityType: sp.entityType }} />
        </div>
    )
}
