import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PageHeader, Card, Table, Td, Badge, btn, fmtDate } from '@/components/admin/ui'
import { FormModalButton } from '@/components/admin/client'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { getSupplier } from '@/lib/server/services/purchasing'
import { supplierFields, paymentMethodOptions, today } from '@/lib/admin-fields'
import { naira } from '@/lib/money'
import { AppError } from '@/lib/server/errors'

export const metadata = { title: 'Supplier' }

export default async function SupplierPage({ params }) {
    const user = await requireStaffPage('suppliers.view')
    const { id } = await params
    let s
    try { s = await getSupplier(id) } catch (e) { if (e instanceof AppError) notFound(); throw e }
    const openPOs = s.purchaseOrders.filter((p) => p.status !== 'CANCELLED')
    return (
        <div className="space-y-6">
            <PageHeader back={{ href: '/admin/suppliers', label: 'Suppliers' }} title={s.name} subtitle={<>Balance owed: <b className={s.balanceKobo > 0 ? 'text-amber-700' : ''}>{naira(s.balanceKobo)}</b></>}
                actions={<>
                    {has(user, 'purchasing.manage') && <Link href={`/admin/purchase-orders/new?supplierId=${s.id}`} className={btn.ghost}>+ Purchase order</Link>}
                    {has(user, 'supplier_payments.manage') && <FormModalButton label="Record payment" title={`Pay ${s.name}`} buttonClass={btn.green} path={`admin/suppliers/${s.id}/payments`}
                        fields={[{ name: 'amountKobo', label: 'Amount', type: 'money', required: true }, { name: 'paidAt', label: 'Date paid', type: 'date', required: true, default: today() },
                            { name: 'method', label: 'Method', type: 'select', options: paymentMethodOptions }, { name: 'reference', label: 'Reference' },
                            { name: 'purchaseOrderId', label: 'For purchase order (optional)', type: 'select', options: openPOs.map((p) => ({ value: p.id, label: `${p.number} — ${naira(p.total_kobo)}` })), col: 2 }, { name: 'notes', label: 'Notes', type: 'textarea' }]}
                        initial={{ amountKobo: s.balanceKobo > 0 ? s.balanceKobo : '' }} />}
                    {has(user, 'suppliers.manage') && <FormModalButton label="Edit" title="Edit supplier" buttonClass={btn.ghost} fields={supplierFields} path={`admin/suppliers/${s.id}`} method="PUT" initial={s} wide />}
                </>} />
            <div className="grid lg:grid-cols-3 gap-6">
                <Card title="Details">
                    <dl className="text-sm space-y-2">
                        {[['Contact', s.contactName], ['Phone', s.phone], ['Email', s.email], ['Address', s.address], ['Bank', [s.bankName, s.accountName, s.accountNumber].filter(Boolean).join(' · ')], ['Notes', s.notes]].map(([k, v]) => v ? <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd>{v}</dd></div> : null)}
                        <Badge value={s.isActive ? 'ACTIVE' : 'DEACTIVATED'} />
                    </dl>
                </Card>
                <div className="lg:col-span-2 space-y-6">
                    <Card title="Purchase orders" pad={false}>
                        <Table head={['PO', 'Status', 'Total', 'Created']} empty="No purchase orders">
                            {s.purchaseOrders.map((p) => <tr key={p.id}><Td><Link href={`/admin/purchase-orders/${p.id}`} className="text-blue-700 font-medium">{p.number}</Link></Td><Td><Badge value={p.status} /></Td><Td>{naira(p.total_kobo)}</Td><Td className="text-xs text-slate-500">{fmtDate(p.created_at)}</Td></tr>)}
                        </Table>
                    </Card>
                    <Card title="Payments made" pad={false}>
                        <Table head={['Date', 'Amount', 'Method / ref', 'PO', 'By']} empty="No payments recorded">
                            {s.payments.map((p) => <tr key={p.id}><Td>{fmtDate(p.paid_at)}</Td><Td className="font-medium">{naira(p.amount_kobo)}</Td><Td className="text-xs">{p.method}<span className="block text-slate-500">{p.reference}</span></Td><Td className="text-xs">{p.po_number || '—'}</Td><Td className="text-xs text-slate-500">{p.recorded_by}</Td></tr>)}
                        </Table>
                    </Card>
                </div>
            </div>
        </div>
    )
}
