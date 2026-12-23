'use client'
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { CheckCircle2, FileText, XCircle, ExternalLink, AlertTriangle } from 'lucide-react'
import { api } from '@/lib/client/api'
import { naira, toKobo } from '@/lib/money'
import { Card, Badge, btn, input, label, fmtDateTime } from './ui'
import { Modal } from './client'

const ISSUE = ['READY_FOR_DISPATCH', 'SHIPPED', 'DELIVERED']

export default function OrderActions({ order: o, available, perms }) {
    const router = useRouter()
    const [busy, setBusy] = useState(false)
    const balance = o.totalKobo - o.paidKobo
    const [pay, setPay] = useState({ amount: String(balance / 100), method: o.channel === 'ONLINE' ? 'BANK_TRANSFER' : 'CASH', reference: '', receiptId: o.receipts.find((r) => r.status === 'PENDING')?.id || '' })
    const [status, setStatus] = useState(o.nextStatuses.find((s) => s !== 'CANCELLED') || '')
    const [tracking, setTracking] = useState(o.trackingRef || '')
    const [statusNote, setStatusNote] = useState('')
    const [serials, setSerials] = useState({})
    const [note, setNote] = useState(''), [internal, setInternal] = useState(true)
    const [modal, setModal] = useState(null)
    const [ret, setRet] = useState({ orderItemId: '', quantity: 1, condition: 'RESTOCK', serialUnitId: '', reason: '' })
    const [refund, setRefund] = useState({ amount: String((o.paidKobo - o.refundedKobo) / 100), reason: '', method: 'Bank transfer', reference: '' })
    const [cancelReason, setCancelReason] = useState('')
    const [rejectNote, setRejectNote] = useState('')
    const serialItems = o.items.filter((i) => i.tracking === 'SERIALIZED')
    const needsImei = ISSUE.includes(status) && !o.stockIssued && serialItems.length > 0
    const paid = o.paymentStatus === 'PAID'
    const closed = ['CANCELLED', 'RETURNED', 'REFUNDED'].includes(o.status)

    const call = async (path, body, msg, after) => {
        setBusy(true)
        try { await api(path, { method: 'POST', body }); toast.success(msg); after?.(); router.refresh() }
        catch (e) { toast.error(e.message) } finally { setBusy(false) }
    }
    const pickSerial = (itemId, idx, value) => setSerials((s) => { const arr = [...(s[itemId] || [])]; arr[idx] = value; return { ...s, [itemId]: arr } })
    const optionsFor = (item) => available.filter((u) => u.variantId === item.variantId)
    const returnItem = useMemo(() => o.items.find((i) => i.id === ret.orderItemId), [o.items, ret.orderItemId])

    return (
        <div className="space-y-6">
            {o.receipts.length > 0 && (
                <Card title={`Payment receipts (${o.receipts.length})`}>
                    <div className="grid sm:grid-cols-2 gap-4">
                        {o.receipts.map((r) => (
                            <div key={r.id} className="border border-slate-200 rounded-lg overflow-hidden">
                                <a href={r.url} target="_blank" rel="noopener noreferrer" className="block bg-slate-50 h-48 grid place-items-center">
                                    {r.mimeType === 'application/pdf' ? <span className="flex flex-col items-center text-slate-500 text-sm"><FileText size={36} /> Open PDF receipt</span>
                                        // eslint-disable-next-line @next/next/no-img-element
                                        : <img src={r.url} alt="Payment receipt" className="max-h-48 object-contain" />}
                                </a>
                                <div className="p-3 text-xs space-y-1">
                                    <div className="flex items-center justify-between"><Badge value={r.status} /><a href={r.url} target="_blank" className="text-blue-700 flex items-center gap-1">Full size <ExternalLink size={11} /></a></div>
                                    <p className="text-slate-500">Uploaded {fmtDateTime(r.createdAt)}{r.senderName ? ` · sender: ${r.senderName}` : ''}</p>
                                    {r.reviewNote && <p className="text-slate-500">Note: {r.reviewNote}</p>}
                                    {r.status === 'PENDING' && perms['orders.confirm_payment'] && (
                                        <div className="flex gap-2 pt-1">
                                            <button onClick={() => { setPay((p) => ({ ...p, receiptId: r.id })); document.getElementById('confirm-pay')?.scrollIntoView({ behavior: 'smooth' }) }} className="text-green-700 font-medium">Use to confirm</button>
                                            <button onClick={() => setModal({ type: 'reject', receiptId: r.id })} className="text-red-600">Reject</button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {!paid && !['RETURNED', 'REFUNDED'].includes(o.status) && perms['orders.confirm_payment'] && o.paymentStatus !== 'PARTIALLY_REFUNDED' && (
                <Card title="Confirm payment" className="border-green-300">
                    <form id="confirm-pay" onSubmit={(e) => { e.preventDefault(); call(`admin/orders/${o.id}/confirm-payment`, { amountKobo: toKobo(pay.amount), method: pay.method, reference: pay.reference || null, receiptId: pay.receiptId || null }, 'Payment confirmed') }} className="space-y-4">
                        <p className="text-sm bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3 flex gap-2"><AlertTriangle size={16} className="shrink-0 mt-0.5" /> Check your bank app or statement first. Screenshots can be faked, so only confirm money that has actually arrived.</p>
                        {o.status === 'CANCELLED' && <p className="text-sm text-slate-600">This order was cancelled (reservation expired). Confirming will reopen it if the stock is still available.</p>}
                        <div className="grid sm:grid-cols-2 gap-3">
                            <label className="text-sm">Amount received (₦)<input className={`${input} mt-1`} type="number" step="0.01" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} required /><span className="text-xs text-slate-500">Balance due: {naira(balance)}</span></label>
                            <label className="text-sm">Method<select className={`${input} mt-1`} value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>{['BANK_TRANSFER', 'CASH', 'POS', 'OTHER'].map((m) => <option key={m} value={m}>{label(m)}</option>)}</select></label>
                            <label className="text-sm">Bank reference / session ID<input className={`${input} mt-1`} value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} placeholder="From your bank alert" /></label>
                            <label className="text-sm">Receipt<select className={`${input} mt-1`} value={pay.receiptId} onChange={(e) => setPay({ ...pay, receiptId: e.target.value })}><option value="">— none —</option>{o.receipts.filter((r) => r.status === 'PENDING').map((r) => <option key={r.id} value={r.id}>Receipt {fmtDateTime(r.createdAt)}</option>)}</select></label>
                        </div>
                        <button disabled={busy} className={btn.green}><CheckCircle2 size={16} /> Confirm payment received</button>
                    </form>
                </Card>
            )}

            {!closed && perms['orders.update'] && o.nextStatuses.filter((s) => s !== 'CANCELLED').length > 0 && (
                <Card title="Update status">
                    {!paid ? <p className="text-sm text-slate-500">Confirm payment before processing this order.</p> : (
                        <form onSubmit={(e) => { e.preventDefault(); call(`admin/orders/${o.id}/status`, { status, trackingRef: tracking || null, note: statusNote || null, serials: needsImei ? serials : undefined }, `Order marked ${label(status)}`, () => setStatusNote('')) }} className="space-y-4">
                            <div className="flex flex-wrap gap-2">
                                {o.nextStatuses.filter((s) => s !== 'CANCELLED').map((s) => <button type="button" key={s} onClick={() => setStatus(s)} className={`px-3 py-1.5 rounded-full text-sm border ${status === s ? 'bg-slate-800 text-white border-slate-800' : 'border-slate-300'}`}>{label(s)}</button>)}
                            </div>
                            {needsImei && (
                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3">
                                    <p className="text-sm text-blue-900 font-medium">Scan or select the IMEI of each phone being sent. This takes it out of stock and links it to the customer.</p>
                                    {serialItems.map((it) => (
                                        <div key={it.id}>
                                            <p className="text-sm">{it.productName} <span className="text-slate-500">({it.variantName}) × {it.quantity}</span></p>
                                            {Array.from({ length: it.quantity }, (_, idx) => (
                                                <div key={idx} className="flex gap-2 mt-1.5">
                                                    <input list={`imeis-${it.id}`} className={`${input} font-mono`} placeholder="Scan IMEI or pick from list" value={serials[it.id]?.[idx] || ''} onChange={(e) => pickSerial(it.id, idx, e.target.value.trim())} required />
                                                </div>
                                            ))}
                                            <datalist id={`imeis-${it.id}`}>{optionsFor(it).map((u) => <option key={u.id} value={u.imei1 || u.serialNumber}>{u.imei2 ? `IMEI2 ${u.imei2}` : ''}</option>)}</datalist>
                                            <p className="text-xs text-slate-500 mt-1">{optionsFor(it).length} unit(s) of this variant in stock</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <div className="grid sm:grid-cols-2 gap-3">
                                <label className="text-sm">Delivery tracking ref (optional)<input className={`${input} mt-1`} value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="e.g. GIG waybill number" /></label>
                                <label className="text-sm">Message to customer (optional)<input className={`${input} mt-1`} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="Shown on their order page" /></label>
                            </div>
                            <button disabled={busy || !status} className={btn.primary}>Mark as {label(status)}</button>
                        </form>
                    )}
                </Card>
            )}

            <Card title="Notes & other actions">
                <form onSubmit={(e) => { e.preventDefault(); call(`admin/orders/${o.id}/notes`, { note, isInternal: internal }, 'Note added', () => setNote('')) }} className="flex flex-wrap gap-2 items-center">
                    <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note…" className={`${input} flex-1 min-w-48`} required />
                    <label className="text-xs flex items-center gap-1 text-slate-600"><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Staff only</label>
                    <button disabled={busy} className={btn.ghost}>Add note</button>
                </form>
                <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-slate-100">
                    {perms['orders.cancel'] && o.nextStatuses.includes('CANCELLED') && <button onClick={() => setModal({ type: 'cancel' })} className={`${btn.ghost} !text-red-600`}><XCircle size={15} /> Cancel order</button>}
                    {perms['orders.refund'] && o.stockIssued && o.items.some((i) => i.returnedQty < i.quantity) && <button onClick={() => { setRet({ orderItemId: o.items[0].id, quantity: 1, condition: 'RESTOCK', serialUnitId: '', reason: '' }); setModal({ type: 'return' }) }} className={btn.ghost}>Record return</button>}
                    {perms['orders.refund'] && o.paidKobo - o.refundedKobo > 0 && <button onClick={() => setModal({ type: 'refund' })} className={btn.ghost}>Record refund</button>}
                </div>
            </Card>

            <Modal open={modal?.type === 'reject'} onClose={() => setModal(null)} title="Reject receipt">
                <form onSubmit={(e) => { e.preventDefault(); call(`admin/orders/${o.id}/receipts/${modal.receiptId}/reject`, { note: rejectNote || null }, 'Receipt rejected', () => setModal(null)) }} className="space-y-3">
                    <p className="text-sm text-slate-600">The customer will see this on their order page.</p>
                    <input className={input} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} placeholder="Reason, e.g. payment not received yet" />
                    <button disabled={busy} className={btn.danger}>Reject receipt</button>
                </form>
            </Modal>
            <Modal open={modal?.type === 'cancel'} onClose={() => setModal(null)} title="Cancel order">
                <form onSubmit={(e) => { e.preventDefault(); call(`admin/orders/${o.id}/cancel`, { reason: cancelReason || null }, 'Order cancelled', () => setModal(null)) }} className="space-y-3">
                    <p className="text-sm text-slate-600">Reserved stock goes back on sale.{paid && <b className="text-red-600"> This order is paid — record a refund afterwards.</b>}</p>
                    <input className={input} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Reason (shown to customer)" />
                    <button disabled={busy} className={btn.danger}>Cancel order</button>
                </form>
            </Modal>
            <Modal open={modal?.type === 'return'} onClose={() => setModal(null)} title="Record a return">
                <form onSubmit={(e) => { e.preventDefault(); call(`admin/orders/${o.id}/return`, { ...ret, quantity: Number(ret.quantity), serialUnitId: ret.serialUnitId || null, reason: ret.reason || null }, 'Return recorded', () => setModal(null)) }} className="space-y-3">
                    <label className="block text-sm">Item<select className={`${input} mt-1`} value={ret.orderItemId} onChange={(e) => setRet({ ...ret, orderItemId: e.target.value, serialUnitId: '' })}>{o.items.filter((i) => i.returnedQty < i.quantity).map((i) => <option key={i.id} value={i.id}>{i.productName} ({i.variantName}) — {i.quantity - i.returnedQty} returnable</option>)}</select></label>
                    {returnItem?.tracking === 'SERIALIZED' ? (
                        <label className="block text-sm">IMEI being returned<select className={`${input} mt-1`} value={ret.serialUnitId} onChange={(e) => setRet({ ...ret, serialUnitId: e.target.value, quantity: 1 })} required><option value="">Select…</option>{returnItem.serials.filter((s) => s.status === 'SOLD').map((s) => <option key={s.id} value={s.id}>{s.imei1 || s.serialNumber}</option>)}</select></label>
                    ) : <label className="block text-sm">Quantity<input type="number" min={1} max={returnItem ? returnItem.quantity - returnItem.returnedQty : 1} className={`${input} mt-1`} value={ret.quantity} onChange={(e) => setRet({ ...ret, quantity: e.target.value })} /></label>}
                    <label className="block text-sm">Condition<select className={`${input} mt-1`} value={ret.condition} onChange={(e) => setRet({ ...ret, condition: e.target.value })}><option value="RESTOCK">Good — put back in stock</option><option value="DAMAGED">Damaged / faulty — don't resell</option></select></label>
                    <input className={input} value={ret.reason} onChange={(e) => setRet({ ...ret, reason: e.target.value })} placeholder="Reason for return" />
                    <button disabled={busy} className={btn.primary}>Record return</button>
                </form>
            </Modal>
            <Modal open={modal?.type === 'refund'} onClose={() => setModal(null)} title="Record a refund">
                <form onSubmit={(e) => { e.preventDefault(); call(`admin/orders/${o.id}/refund`, { amountKobo: toKobo(refund.amount), reason: refund.reason, method: refund.method || null, reference: refund.reference || null }, 'Refund recorded', () => setModal(null)) }} className="space-y-3">
                    <p className="text-sm text-slate-600">Record money you've already sent back to the customer. Refundable: {naira(o.paidKobo - o.refundedKobo)}.</p>
                    <label className="block text-sm">Amount (₦)<input type="number" step="0.01" className={`${input} mt-1`} value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: e.target.value })} required /></label>
                    <input className={input} value={refund.reason} onChange={(e) => setRefund({ ...refund, reason: e.target.value })} placeholder="Reason" required />
                    <div className="grid grid-cols-2 gap-2"><input className={input} value={refund.method} onChange={(e) => setRefund({ ...refund, method: e.target.value })} placeholder="Method" /><input className={input} value={refund.reference} onChange={(e) => setRefund({ ...refund, reference: e.target.value })} placeholder="Transfer reference" /></div>
                    <button disabled={busy} className={btn.danger}>Record refund</button>
                </form>
            </Modal>
        </div>
    )
}
