import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { Printer, MessageCircle, Phone, Mail } from 'lucide-react'
import { PageHeader, Card, Badge, Table, Td, fmtDateTime, btn, label } from '@/components/admin/ui'
import OrderActions from '@/components/admin/OrderActions'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { adminGetOrder } from '@/lib/server/services/orders'
import { availableSerials } from '@/lib/server/services/inventory'
import { getStoreSettings } from '@/lib/server/settings'
import { naira } from '@/lib/money'
import { stateName } from '@/lib/ng'
import { waLink, SITE_URL } from '@/lib/site'
import { AppError } from '@/lib/server/errors'

export const metadata = { title: 'Order' }

export default async function OrderDetail({ params }) {
    const user = await requireStaffPage('orders.view')
    const { id } = await params
    let o
    try { o = await adminGetOrder(id) } catch (e) { if (e instanceof AppError) notFound(); throw e }
    const settings = await getStoreSettings()
    const serialVariantIds = o.items.filter((i) => i.tracking === 'SERIALIZED').map((i) => i.variantId)
    const available = !o.stockIssued && serialVariantIds.length ? await availableSerials(serialVariantIds) : []
    const fin = has(user, 'finance.view')
    const cost = o.items.reduce((s, i) => s + (i.unitCostKobo || 0) * i.quantity, 0)
    const link = `${SITE_URL}/order/${o.number}?t=${o.accessToken}`
    const isWalkIn = o.customerPhone === '00000000000'
    const perms = Object.fromEntries(['orders.update', 'orders.confirm_payment', 'orders.cancel', 'orders.refund'].map((p) => [p, has(user, p)]))
    return (
        <div className="space-y-6">
            <PageHeader back={{ href: '/admin/orders', label: 'Orders' }} title={<span className="flex flex-wrap items-center gap-2">{o.number} <Badge value={o.status} /> <Badge value={o.paymentStatus} /> <Badge value={o.channel} /></span>}
                subtitle={`Placed ${fmtDateTime(o.placedAt)}${o.paidAt ? ` · paid ${fmtDateTime(o.paidAt)}` : ''}`}
                actions={<Link href={`/admin/print/invoice/${o.id}`} target="_blank" className={btn.ghost}><Printer size={16} /> {o.paymentStatus === 'PAID' ? 'Print receipt' : 'Print invoice'}</Link>} />
            <div className="grid xl:grid-cols-[1fr_380px] gap-6 items-start">
                <div className="space-y-6">
                    <OrderActions order={JSON.parse(JSON.stringify(o))} available={available} perms={perms} />
                    <Card title="Items" pad={false}>
                        <Table head={['Product', 'Qty', 'Unit price', 'Total', ...(fin ? ['Unit cost'] : []), 'IMEI / serial']}>
                            {o.items.map((i) => (
                                <tr key={i.id}>
                                    <Td><div className="flex items-center gap-3"><div className="relative size-11 bg-slate-100 rounded shrink-0">{i.image && <Image src={i.image} alt="" fill sizes="44px" className="object-contain p-1" />}</div><div><Link href={`/p/${i.slug}`} target="_blank" className="hover:underline">{i.productName}</Link><p className="text-xs text-slate-500">{i.variantName} · <span className="font-mono">{i.sku}</span></p></div></div></Td>
                                    <Td>{i.quantity}{i.returnedQty > 0 && <p className="text-xs text-orange-600">{i.returnedQty} returned</p>}</Td>
                                    <Td>{naira(i.unitPriceKobo)}</Td><Td className="font-medium">{naira(i.lineTotalKobo)}</Td>
                                    {fin && <Td className="text-slate-500">{i.unitCostKobo != null ? naira(i.unitCostKobo) : '—'}</Td>}
                                    <Td className="font-mono text-xs">{i.serials.length ? i.serials.map((s) => <Link key={s.id} href={`/admin/imei?q=${s.imei1 || s.serialNumber}`} className="block text-blue-700">{s.imei1 || s.serialNumber}</Link>) : i.tracking === 'SERIALIZED' ? <span className="text-slate-400 font-sans">assigned on dispatch</span> : '—'}</Td>
                                </tr>
                            ))}
                        </Table>
                        <dl className="px-5 py-4 text-sm space-y-1.5 border-t border-slate-100 max-w-sm ml-auto">
                            <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{naira(o.subtotalKobo)}</dd></div>
                            {o.discountKobo > 0 && <div className="flex justify-between text-green-700"><dt>Discount {o.couponCode && `(${o.couponCode})`}</dt><dd>-{naira(o.discountKobo)}</dd></div>}
                            <div className="flex justify-between"><dt className="text-slate-500">Delivery</dt><dd>{naira(o.deliveryFeeKobo)}</dd></div>
                            <div className="flex justify-between font-semibold text-base"><dt>Total</dt><dd>{naira(o.totalKobo)}</dd></div>
                            <div className="flex justify-between text-slate-500"><dt>Paid</dt><dd>{naira(o.paidKobo)}</dd></div>
                            {o.refundedKobo > 0 && <div className="flex justify-between text-rose-600"><dt>Refunded</dt><dd>-{naira(o.refundedKobo)}</dd></div>}
                            {fin && o.stockIssued && <div className="flex justify-between text-slate-500 border-t border-slate-100 pt-1.5"><dt>Gross profit on items</dt><dd>{naira(o.subtotalKobo - o.discountKobo - cost)}</dd></div>}
                        </dl>
                    </Card>
                    <Card title="Timeline">
                        <ol className="relative border-l border-slate-200 ml-2 space-y-4">
                            {o.events.slice().reverse().map((e) => (
                                <li key={e.id} className="ml-4">
                                    <span className={`absolute -left-1.5 size-3 rounded-full ${e.type === 'PAYMENT' ? 'bg-green-500' : e.type === 'NOTE' ? 'bg-slate-400' : e.type === 'RECEIPT' ? 'bg-amber-500' : 'bg-blue-500'}`} />
                                    <p className="text-sm text-slate-800">{e.to_status && e.type === 'STATUS' ? <b>{label(e.to_status)}</b> : null} {e.note}{e.is_internal && e.type === 'NOTE' && <span className="ml-2 text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">internal</span>}</p>
                                    <p className="text-xs text-slate-400">{fmtDateTime(e.created_at)}{e.actor_name ? ` · ${e.actor_name}` : ''}</p>
                                </li>
                            ))}
                        </ol>
                    </Card>
                </div>
                <div className="space-y-6">
                    <Card title="Customer">
                        <div className="text-sm space-y-1.5">
                            <p className="font-medium">{o.customerName}</p>
                            {!isWalkIn && <>
                                <p className="flex items-center gap-2"><Phone size={14} /> <a href={`tel:${o.customerPhone}`}>{o.customerPhone}</a></p>
                                <a href={waLink(o.customerPhone, `Hello ${o.customerName.split(' ')[0]}, this is ICONIUM about your order ${o.number}.`)} target="_blank" className="flex items-center gap-2 text-green-700"><MessageCircle size={14} /> WhatsApp customer</a>
                            </>}
                            {o.customerEmail && <p className="flex items-center gap-2"><Mail size={14} /> {o.customerEmail}</p>}
                            {has(user, 'customers.view') && o.customer && !isWalkIn && <Link href={`/admin/customers/${o.customer.id}`} className="text-xs text-blue-700">View customer history →</Link>}
                        </div>
                        <div className="text-sm mt-4 pt-4 border-t border-slate-100">
                            <p className="text-xs uppercase text-slate-400 mb-1">{o.deliveryMethod === 'PICKUP' ? 'Pickup at shop' : 'Delivery address'}</p>
                            {o.deliveryMethod === 'DELIVERY' ? <p>{o.shipAddress}<br />{o.shipCity}, {stateName(o.shipState)}{o.shipLandmark && <><br /><span className="text-slate-500">Landmark: {o.shipLandmark}</span></>}</p> : <p className="text-slate-500">{settings.pickupAddress}</p>}
                            {o.trackingRef && <p className="mt-2">Tracking: <b>{o.trackingRef}</b></p>}
                            {o.customerNote && <p className="mt-2 bg-amber-50 rounded p-2 text-amber-900">“{o.customerNote}”</p>}
                        </div>
                    </Card>
                    <Card title="Customer order link">
                        <p className="text-xs text-slate-500 mb-2">Send this private link to the customer to pay, upload a receipt or track the order.</p>
                        <input readOnly value={link} className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded p-2" />
                        {!isWalkIn && <a href={waLink(o.customerPhone, `Here is your ICONIUM order link: ${link}`)} target="_blank" className="inline-block mt-2 text-xs text-green-700">Send via WhatsApp →</a>}
                    </Card>
                    {o.payments.length > 0 && (
                        <Card title="Payments">
                            <ul className="text-sm space-y-2">{o.payments.map((p) => <li key={p.id} className="flex justify-between gap-3"><span>{naira(p.amount_kobo)} · {label(p.method)}{p.reference && <span className="block text-xs text-slate-500">Ref {p.reference}</span>}</span><span className="text-xs text-slate-500 text-right">{fmtDateTime(p.confirmed_at)}<br />{p.confirmed_by}</span></li>)}</ul>
                        </Card>
                    )}
                    {o.refunds.length > 0 && (
                        <Card title="Refunds">
                            <ul className="text-sm space-y-2">{o.refunds.map((r) => <li key={r.id}><b>{naira(r.amount_kobo)}</b> — {r.reason}<span className="block text-xs text-slate-500">{fmtDateTime(r.created_at)} · {r.created_by}{r.reference ? ` · ref ${r.reference}` : ''}</span></li>)}</ul>
                        </Card>
                    )}
                </div>
            </div>
        </div>
    )
}
