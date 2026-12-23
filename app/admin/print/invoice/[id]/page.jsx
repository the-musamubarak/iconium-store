import { notFound } from 'next/navigation'
import { requireStaffPage } from '@/lib/server/admin-page'
import { adminGetOrder } from '@/lib/server/services/orders'
import { getStoreSettings } from '@/lib/server/settings'
import { naira as nairaWhole } from '@/lib/money'
import { stateName } from '@/lib/ng'
import { AppError } from '@/lib/server/errors'
import PrintButton from '@/components/admin/PrintButton'

export const dynamic = 'force-dynamic'
const naira = (k) => nairaWhole(k, { decimals: Number(k) % 100 !== 0 })
export const metadata = { title: 'Invoice', robots: { index: false } }

export default async function Invoice({ params }) {
    await requireStaffPage('orders.view')
    const { id } = await params
    let o
    try { o = await adminGetOrder(id) } catch (e) { if (e instanceof AppError) notFound(); throw e }
    const s = await getStoreSettings()
    const isReceipt = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(o.paymentStatus)
    const d = (x) => (x ? new Date(x).toLocaleString('en-NG', { timeZone: 'Africa/Lagos', dateStyle: 'medium', timeStyle: 'short' }) : '')
    return (
        <div className="max-w-3xl mx-auto p-8 text-sm text-slate-800 bg-white print:p-0">
            <div className="flex justify-between items-start border-b-2 border-slate-800 pb-4">
                <div>
                    <p className="text-3xl font-semibold"><span className="text-green-600">icon</span>ium<span className="text-green-600">.</span></p>
                    <p className="text-[10px] uppercase tracking-widest text-slate-500">{s.tagline}</p>
                    <p className="mt-2 text-xs text-slate-600 max-w-60">{s.address}<br />{s.phone} · {s.email}</p>
                </div>
                <div className="text-right">
                    <p className="text-2xl font-semibold uppercase">{isReceipt ? 'Receipt' : 'Invoice'}</p>
                    <p className="font-mono">{o.number}</p>
                    <p className="text-xs text-slate-500">Date: {d(o.placedAt)}</p>
                    {o.paidAt && <p className="text-xs text-slate-500">Paid: {d(o.paidAt)}</p>}
                </div>
            </div>
            <div className="grid grid-cols-2 gap-6 my-6">
                <div><p className="text-xs uppercase text-slate-500 mb-1">Billed to</p><p className="font-medium">{o.customerName}</p>{o.customerPhone !== '00000000000' && <p>{o.customerPhone}</p>}{o.customerEmail && <p>{o.customerEmail}</p>}</div>
                <div><p className="text-xs uppercase text-slate-500 mb-1">{o.deliveryMethod === 'PICKUP' ? 'Collection' : 'Deliver to'}</p>{o.deliveryMethod === 'PICKUP' ? <p>Store pickup</p> : <p>{o.shipAddress}<br />{o.shipCity}, {stateName(o.shipState)}</p>}</div>
            </div>
            <table className="w-full border-collapse">
                <thead><tr className="border-b border-slate-300 text-left text-xs uppercase text-slate-500"><th className="py-2">Item</th><th className="py-2 text-center">Qty</th><th className="py-2 text-right">Unit price</th><th className="py-2 text-right">Amount</th></tr></thead>
                <tbody>
                    {o.items.map((i) => (
                        <tr key={i.id} className="border-b border-slate-100 align-top">
                            <td className="py-2">{i.productName}<p className="text-xs text-slate-500">{i.variantName} · SKU {i.sku}</p>{i.serials.length > 0 && <p className="text-xs font-mono">IMEI/SN: {i.serials.map((x) => x.imei1 || x.serialNumber).join(', ')}</p>}</td>
                            <td className="py-2 text-center">{i.quantity}</td><td className="py-2 text-right">{naira(i.unitPriceKobo)}</td><td className="py-2 text-right">{naira(i.lineTotalKobo)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <div className="flex justify-end mt-4">
                <dl className="w-64 space-y-1">
                    <div className="flex justify-between"><dt>Subtotal</dt><dd>{naira(o.subtotalKobo)}</dd></div>
                    {o.discountKobo > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>-{naira(o.discountKobo)}</dd></div>}
                    <div className="flex justify-between"><dt>Delivery</dt><dd>{naira(o.deliveryFeeKobo)}</dd></div>
                    <div className="flex justify-between font-semibold text-base border-t border-slate-300 pt-1"><dt>Total</dt><dd>{naira(o.totalKobo)}</dd></div>
                    <div className="flex justify-between text-slate-600"><dt>Amount paid</dt><dd>{naira(o.paidKobo)}</dd></div>
                    {o.refundedKobo > 0 && <div className="flex justify-between text-slate-600"><dt>Refunded</dt><dd>-{naira(o.refundedKobo)}</dd></div>}
                    {!isReceipt && <div className="flex justify-between font-semibold"><dt>Balance due</dt><dd>{naira(o.totalKobo - o.paidKobo)}</dd></div>}
                </dl>
            </div>
            {!isReceipt && <div className="mt-6 p-4 border border-slate-300 rounded"><p className="font-medium">Pay by bank transfer</p><p>{s.bankName} · {s.accountName} · <b>{s.accountNumber}</b></p><p className="text-xs text-slate-500">Use {o.number} as your transfer narration.</p></div>}
            <p className="mt-8 text-xs text-slate-500">Warranty is as stated on each product. Keep this {isReceipt ? 'receipt' : 'invoice'} for warranty claims. Thank you for shopping with {s.storeName}.</p>
            <PrintButton />
        </div>
    )
}
