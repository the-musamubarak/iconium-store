import Link from 'next/link'
import { PageHeader, Table, Td, Badge, Pagination, FilterBar, input, fmtDateTime, label } from '@/components/admin/ui'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { listMovements } from '@/lib/server/services/inventory'
import { naira } from '@/lib/money'

export const metadata = { title: 'Stock movements' }
const TYPES = ['OPENING', 'RECEIPT', 'SALE', 'RETURN', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'DAMAGE']

export default async function Movements({ searchParams }) {
    const user = await requireStaffPage('inventory.view')
    const sp = await searchParams
    const data = await listMovements({ variantId: sp.variantId, type: sp.type, page: Number(sp.page) || 1 })
    const fin = has(user, 'finance.view')
    return (
        <div>
            <PageHeader back={{ href: '/admin/inventory', label: 'Inventory' }} title="Stock movement history" subtitle="Every change to stock is recorded here and can't be edited or deleted." />
            <FilterBar action="/admin/inventory/movements"><select name="type" defaultValue={sp.type || ''} className={`${input} w-48`}><option value="">All movement types</option>{TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></FilterBar>
            <Table head={['When', 'Item', 'Type', 'Qty', ...(fin ? ['Unit cost'] : []), 'Reference', 'By']}>
                {data.items.map((m) => (
                    <tr key={m.id}>
                        <Td className="text-xs text-slate-500 whitespace-nowrap">{fmtDateTime(m.created_at)}</Td>
                        <Td>{m.product_name}<p className="text-xs font-mono text-slate-500">{m.sku}{m.imei1 || m.serial_number ? ` · ${m.imei1 || m.serial_number}` : ''}</p></Td>
                        <Td><Badge value={m.type === 'SALE' ? 'SOLD' : m.type === 'DAMAGE' ? 'DAMAGED' : m.quantity > 0 ? 'AVAILABLE' : 'DRAFT'}>{label(m.type)}</Badge></Td>
                        <Td className={m.quantity > 0 ? 'text-green-700' : m.quantity < 0 ? 'text-red-600' : ''}>{m.quantity > 0 ? '+' : ''}{m.quantity}</Td>
                        {fin && <Td className="text-slate-500">{naira(m.unit_cost_kobo)}</Td>}
                        <Td className="text-xs">{m.order_number ? <Link href={`/admin/orders/${m.ref_id}`} className="text-blue-700">{m.order_number}</Link> : m.po_number ? <Link href={`/admin/purchase-orders/${m.ref_id}`} className="text-blue-700">{m.po_number}</Link> : null}{m.reason && <span className="block text-slate-500">{m.reason}</span>}</Td>
                        <Td className="text-xs text-slate-500">{m.user_name || 'system'}</Td>
                    </tr>
                ))}
            </Table>
            <Pagination page={data.page} pages={data.pages} basePath="/admin/inventory/movements" params={{ type: sp.type, variantId: sp.variantId }} />
        </div>
    )
}
