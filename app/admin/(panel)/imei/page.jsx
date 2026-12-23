import Link from 'next/link'
import { PageHeader, Table, Td, Badge, Pagination, FilterBar, input, fmtDate } from '@/components/admin/ui'
import { ActionButton } from '@/components/admin/client'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { listSerials } from '@/lib/server/services/inventory'
import { naira } from '@/lib/money'

export const metadata = { title: 'IMEI / serial numbers' }

export default async function ImeiPage({ searchParams }) {
    const user = await requireStaffPage('imei.view')
    const sp = await searchParams
    const data = await listSerials({ q: sp.q, status: sp.status, variantId: sp.variantId, page: Number(sp.page) || 1 })
    const fin = has(user, 'finance.view'), manage = has(user, 'imei.manage')
    return (
        <div>
            <PageHeader title="IMEI / serial numbers" subtitle="Look up any device: where it came from, who bought it and its warranty history." />
            <FilterBar action="/admin/imei">
                {sp.variantId && <input type="hidden" name="variantId" value={sp.variantId} />}
                <input name="q" defaultValue={sp.q} placeholder="IMEI, serial, order no. or customer phone" className={`${input} w-80 font-mono`} autoFocus />
                <select name="status" defaultValue={sp.status || ''} className={`${input} w-40`}><option value="">Any status</option>{['AVAILABLE', 'SOLD', 'RETURNED', 'DAMAGED'].map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}</select>
            </FilterBar>
            <Table head={['IMEI / serial', 'Product', 'Status', ...(fin ? ['Cost'] : []), 'Sold to', 'Source', '']} empty="No devices match">
                {data.items.map((s) => (
                    <tr key={s.id}>
                        <Td className="font-mono text-xs">{s.imei1 || '—'}{s.imei2 && <span className="block text-slate-500">{s.imei2}</span>}{s.serial_number && <span className="block text-slate-500">SN {s.serial_number}</span>}</Td>
                        <Td>{s.product_name}<p className="text-xs text-slate-500">{s.variant_name} · {s.sku}</p></Td>
                        <Td><Badge value={s.status} /></Td>
                        {fin && <Td className="text-slate-500">{naira(s.cost_kobo)}</Td>}
                        <Td className="text-xs">{s.order_number ? <><Link href={`/admin/orders/${s.order_id_ref}`} className="text-blue-700">{s.order_number}</Link><span className="block">{s.customer_name} · {s.customer_phone}</span><span className="block text-slate-500">{fmtDate(s.sold_at)}</span></> : '—'}</Td>
                        <Td className="text-xs text-slate-500">{s.po_number ? <Link href={`/admin/purchase-orders/${s.purchase_order_id}`} className="text-blue-700">{s.po_number}</Link> : 'Manual receipt'}<span className="block">{fmtDate(s.created_at)}</span></Td>
                        <Td className="text-right">{manage && (s.status === 'AVAILABLE' ? <ActionButton path={`admin/serials/${s.id}`} method="PATCH" body={{ status: 'DAMAGED', reason: 'Marked damaged' }} confirm="Mark this unit as damaged? It will be removed from sellable stock." className="text-xs text-red-600" success="Marked damaged">Mark damaged</ActionButton>
                            : ['DAMAGED', 'RETURNED'].includes(s.status) ? <ActionButton path={`admin/serials/${s.id}`} method="PATCH" body={{ status: 'AVAILABLE', reason: 'Back to stock' }} className="text-xs text-green-700" success="Back in stock">Back to stock</ActionButton> : null)}</Td>
                    </tr>
                ))}
            </Table>
            <Pagination page={data.page} pages={data.pages} basePath="/admin/imei" params={{ q: sp.q, status: sp.status, variantId: sp.variantId }} />
        </div>
    )
}
