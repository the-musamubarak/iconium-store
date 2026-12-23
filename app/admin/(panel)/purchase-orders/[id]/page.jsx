import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PageHeader, Card, Table, Td, Badge, btn, fmtDate, fmtDateTime } from '@/components/admin/ui'
import { ActionButton } from '@/components/admin/client'
import PurchaseOrderForm from '@/components/admin/PurchaseOrderForm'
import ReceivePO from '@/components/admin/ReceivePO'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { getPurchaseOrder, listSuppliers } from '@/lib/server/services/purchasing'
import { naira } from '@/lib/money'
import { AppError } from '@/lib/server/errors'

export const metadata = { title: 'Purchase order' }

export default async function POPage({ params, searchParams }) {
    const user = await requireStaffPage('suppliers.view')
    const [{ id }, sp] = await Promise.all([params, searchParams])
    let po
    try { po = await getPurchaseOrder(id) } catch (e) { if (e instanceof AppError) notFound(); throw e }
    const manage = has(user, 'purchasing.manage')
    if (sp.edit && manage && po.status === 'DRAFT') {
        const suppliers = await listSuppliers({})
        return (<div><PageHeader back={{ href: `/admin/purchase-orders/${id}`, label: po.number }} title={`Edit ${po.number}`} />
            <PurchaseOrderForm poId={id} suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))} initial={{ supplierId: po.supplier_id, expectedAt: po.expected_at ? String(po.expected_at).slice(0, 10) : '', shippingKobo: po.shipping_kobo, otherCostsKobo: po.other_costs_kobo, notes: po.notes,
                items: po.items.map((i) => ({ variantId: i.variant_id, name: `${i.product_name} — ${i.variant_name}`, sku: i.sku, quantity: i.quantity_ordered, unitCost: String(Number(i.unit_cost_kobo) / 100) })) }} /></div>)
    }
    const canReceive = manage && has(user, 'inventory.receive') && ['DRAFT', 'ORDERED', 'PARTIALLY_RECEIVED'].includes(po.status)
    return (
        <div className="space-y-6">
            <PageHeader back={{ href: '/admin/purchase-orders', label: 'Purchase orders' }} title={<span className="flex items-center gap-2">{po.number} <Badge value={po.status} /></span>}
                subtitle={<>Supplier: <Link href={`/admin/suppliers/${po.supplier_id}`} className="text-blue-700">{po.supplier_name}</Link> · created {fmtDateTime(po.created_at)}{po.created_by ? ` by ${po.created_by}` : ''}</>}
                actions={manage && <>
                    {po.status === 'DRAFT' && <Link href={`?edit=1`} className={btn.ghost}>Edit</Link>}
                    {po.status === 'DRAFT' && <ActionButton path={`admin/purchase-orders/${id}/status`} body={{ status: 'ORDERED' }} className={btn.primary} success="Marked as ordered">Mark as ordered</ActionButton>}
                    {['DRAFT', 'ORDERED'].includes(po.status) && <ActionButton path={`admin/purchase-orders/${id}/status`} body={{ status: 'CANCELLED' }} confirm="Cancel this purchase order?" className={`${btn.ghost} !text-red-600`} success="Cancelled">Cancel</ActionButton>}
                    {po.status === 'PARTIALLY_RECEIVED' && <ActionButton path={`admin/purchase-orders/${id}/status`} body={{ status: 'RECEIVED' }} confirm="Close this PO? Outstanding quantities won't be received." className={btn.ghost} success="Closed">Close (no more deliveries)</ActionButton>}
                </>} />
            <Card title="Items" pad={false}>
                <Table head={['Item', 'Ordered', 'Received', 'Unit cost', 'Line total']}>
                    {po.items.map((i) => <tr key={i.id}><Td>{i.product_name}<span className="block text-xs text-slate-500">{i.variant_name} · <span className="font-mono">{i.sku}</span>{i.tracking === 'SERIALIZED' ? ' · IMEI' : ''}</span></Td><Td>{i.quantity_ordered}</Td><Td className={i.quantity_received >= i.quantity_ordered ? 'text-green-700' : 'text-amber-700'}>{i.quantity_received}</Td><Td>{naira(i.unit_cost_kobo)}</Td><Td>{naira(i.quantity_ordered * Number(i.unit_cost_kobo))}</Td></tr>)}
                </Table>
                <dl className="px-5 py-4 text-sm space-y-1 max-w-xs ml-auto border-t border-slate-100">
                    <div className="flex justify-between"><dt>Items</dt><dd>{naira(po.subtotalKobo)}</dd></div>
                    <div className="flex justify-between"><dt>Shipping</dt><dd>{naira(po.shipping_kobo)}</dd></div>
                    <div className="flex justify-between"><dt>Other</dt><dd>{naira(po.other_costs_kobo)}</dd></div>
                    <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{naira(po.totalKobo)}</dd></div>
                </dl>
            </Card>
            {canReceive && <ReceivePO poId={id} items={JSON.parse(JSON.stringify(po.items.filter((i) => i.quantity_received < i.quantity_ordered)))} />}
            {po.notes && <Card title="Notes"><p className="text-sm whitespace-pre-line">{po.notes}</p></Card>}
            {po.expected_at && <p className="text-xs text-slate-500">Expected: {fmtDate(po.expected_at)}</p>}
        </div>
    )
}
