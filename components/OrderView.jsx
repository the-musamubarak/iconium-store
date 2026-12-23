'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { CheckCircle2, Copy, Upload, Clock, PackageCheck, Truck, XCircle, Star, FileText, CreditCard, Loader2 } from 'lucide-react'
import { naira } from '@/lib/money'
import { stateName } from '@/lib/ng'
import { waLink } from '@/lib/site'
import { api } from '@/lib/client/api'

const STEPS = [['PENDING', 'Order placed'], ['CONFIRMED', 'Payment confirmed'], ['PROCESSING', 'Processing'], ['READY_FOR_DISPATCH', 'Ready'], ['SHIPPED', 'Shipped'], ['DELIVERED', 'Delivered']]
const PAY_LABEL = { UNPAID: 'Awaiting payment', AWAITING_CONFIRMATION: 'Receipt received — confirming', PAID: 'Paid', PARTIALLY_REFUNDED: 'Partially refunded', REFUNDED: 'Refunded' }

function copy(text, label) {
    navigator.clipboard?.writeText(text).then(() => toast.success(`${label} copied`)).catch(() => toast(text))
}

function Countdown({ until }) {
    const [now, setNow] = useState(() => Date.now())
    useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t) }, [])
    const ms = new Date(until).getTime() - now
    if (!until || ms <= 0) return null
    const h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60e3)
    return <span>{h}h {m}m</span>
}

function PaystackBox({ o, token, test }) {
    const [email, setEmail] = useState('')
    const [busy, setBusy] = useState(false)
    const pay = async (e) => {
        e.preventDefault(); setBusy(true)
        try {
            const r = await api(`orders/${o.number}/paystack`, { method: 'POST', body: { token, email: email || null } })
            window.location.href = r.authorizationUrl
        } catch (err) { toast.error(err.message); setBusy(false) }
    }
    return (
        <form onSubmit={pay} className="border-2 border-green-600 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
                <h2 className="font-semibold text-lg flex items-center gap-2"><CreditCard size={20} /> Pay {naira(o.totalKobo)} now with Paystack
                    {test && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">TEST MODE</span>}</h2>
                <p className="text-sm text-slate-500">Card, bank transfer or USSD. Confirmed instantly — no receipt needed.</p>
                {!o.hasEmail && <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email (for the Paystack receipt)" className="mt-3 w-full sm:max-w-sm border border-slate-300 rounded-lg px-3 py-2 text-sm" />}
            </div>
            <button disabled={busy} className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-full font-medium disabled:opacity-60 flex items-center justify-center gap-2">{busy && <Loader2 size={16} className="animate-spin" />}{busy ? 'Opening Paystack…' : 'Pay now'}</button>
        </form>
    )
}

export default function OrderView({ order: o, token, isNew, bank, whatsappNumber, paystack, paystackReturnRef }) {
    const router = useRouter()
    const [file, setFile] = useState(null)
    const [sender, setSender] = useState('')
    const [uploading, setUploading] = useState(false)
    const [review, setReview] = useState(null)
    const [verifying, setVerifying] = useState(!!paystackReturnRef)
    useEffect(() => {
        if (!paystackReturnRef) return
        let cancelled = false
        const clean = () => router.replace(`/order/${o.number}?t=${encodeURIComponent(token)}`, { scroll: false })
        ;(async () => {
            // The webhook may take a few seconds; retry briefly while Paystack finalises the payment.
            for (let i = 0; i < 4 && !cancelled; i++) {
                try {
                    const r = await api(`orders/${o.number}/paystack/verify`, { method: 'POST', body: { token, reference: paystackReturnRef } })
                    if (r.status === 'success') { toast.success('Payment received — thank you! Your order is confirmed.'); break }
                    if (r.status === 'abandoned' || r.status === 'failed') { toast.error(r.status === 'failed' ? 'The payment failed. You can try again or pay by bank transfer.' : 'Payment was not completed. You can try again below.'); break }
                    if (r.status === 'problem') { toast.error('We received your payment but need to check it. Our team will contact you shortly.'); break }
                } catch (err) { if (i === 3) toast.error(err.message) }
                await new Promise((res) => setTimeout(res, 3000))
            }
            if (!cancelled) { setVerifying(false); clean(); router.refresh() }
        })()
        return () => { cancelled = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [paystackReturnRef])
    const unpaid = ['UNPAID', 'AWAITING_CONFIRMATION'].includes(o.paymentStatus) && !['CANCELLED', 'REFUNDED', 'RETURNED'].includes(o.status)
    const stepIndex = STEPS.findIndex(([s]) => s === o.status)
    const itemsText = o.items.map((i) => `${i.quantity} x ${i.productName}${i.variantName ? ` (${i.variantName})` : ''}`).join(', ')
    const waMsg = `Hello ICONIUM, I have paid for my order ${o.number}.\nAmount: ${naira(o.totalKobo)}\nName: ${o.customerName}\nItems: ${itemsText}\nI'm sending my payment receipt now.`

    const upload = async (e) => {
        e.preventDefault()
        if (!file) return toast.error('Choose your receipt image or PDF')
        if (file.size > 4 * 1024 * 1024) return toast.error('File is too large (max 4 MB)')
        setUploading(true)
        try {
            const form = new FormData()
            form.append('file', file); form.append('token', token); form.append('senderName', sender)
            await api(`orders/${o.number}/receipt`, { method: 'POST', form })
            toast.success('Receipt uploaded. We\'ll confirm your payment shortly.')
            setFile(null); router.refresh()
        } catch (err) { toast.error(err.message) } finally { setUploading(false) }
    }
    const submitReview = async (e) => {
        e.preventDefault()
        try {
            await api(`orders/${o.number}/reviews`, { method: 'POST', body: { token, productId: review.productId, rating: review.rating, title: review.title || null, body: review.body || null } })
            toast.success('Thanks! Your review will appear after moderation.')
            setReview(null); router.refresh()
        } catch (err) { toast.error(err.message) }
    }

    return (
        <div className="mx-6">
            <div className="max-w-5xl mx-auto my-8 space-y-6">
                {isNew && (
                    <div className="flex items-start gap-3 bg-green-50 border border-green-200 rounded-xl p-4 text-green-800">
                        <CheckCircle2 className="shrink-0 mt-0.5" />
                        <div><p className="font-medium">Order placed! Your order number is {o.number}.</p><p className="text-sm">Bookmark this page — it's your private link to pay{o.paymentMethod === 'PAYSTACK' ? '' : ', upload your receipt'} and track delivery.</p></div>
                    </div>
                )}
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <p className="text-sm text-slate-500">Order</p>
                        <h1 className="text-2xl font-semibold flex items-center gap-2">{o.number} <button onClick={() => copy(o.number, 'Order number')} aria-label="Copy order number"><Copy size={16} className="text-slate-400" /></button></h1>
                        <p className="text-sm text-slate-500">Placed {new Date(o.placedAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                    </div>
                    <div className="text-right">
                        <span className={`inline-block text-sm px-3 py-1 rounded-full ${o.paymentStatus === 'PAID' ? 'bg-green-100 text-green-700' : o.status === 'CANCELLED' ? 'bg-slate-100 text-slate-600' : 'bg-amber-100 text-amber-800'}`}>
                            {o.status === 'CANCELLED' ? 'Cancelled' : PAY_LABEL[o.paymentStatus]}
                        </span>
                    </div>
                </div>

                {o.status === 'CANCELLED' && (
                    <div className="flex gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-700"><XCircle className="shrink-0" /><div>
                        <p className="font-medium">This order was cancelled.</p>
                        <p className="text-sm">{o.events.filter((e) => e.toStatus === 'CANCELLED').slice(-1)[0]?.note || ''} If you already paid, upload your receipt below or message us on WhatsApp and we'll sort it out.</p>
                    </div></div>
                )}

                {verifying && (
                    <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4 text-blue-800"><Loader2 className="animate-spin shrink-0" /><p className="font-medium">Confirming your payment with Paystack…</p></div>
                )}

                {!verifying && paystack && unpaid && o.status === 'PENDING' && o.paymentStatus === 'UNPAID' && <PaystackBox o={o} token={token} test={paystack.test} />}
                {!verifying && paystack && unpaid && o.status === 'PENDING' && o.paymentStatus === 'UNPAID' && <p className="text-center text-sm text-slate-500">— or pay by bank transfer —</p>}

                {!verifying && (unpaid || (o.status === 'CANCELLED' && o.paymentStatus === 'UNPAID')) && (
                    <section className="grid md:grid-cols-2 gap-5">
                        <div className="border-2 border-green-600 rounded-xl p-5">
                            <h2 className="font-semibold text-lg">1. Transfer {naira(o.totalKobo)}</h2>
                            <dl className="mt-4 space-y-3 text-sm">
                                {[['Bank', bank.bankName], ['Account name', bank.accountName], ['Account number', bank.accountNumber], ['Amount', naira(o.totalKobo)], ['Reference / narration', o.number]].map(([k, v]) => (
                                    <div key={k} className="flex items-center justify-between gap-3 bg-slate-50 rounded-lg px-3 py-2.5">
                                        <dt className="text-slate-500">{k}</dt>
                                        <dd className="flex items-center gap-2 font-semibold text-slate-800 text-right">{v}
                                            {['Account number', 'Reference / narration', 'Amount'].includes(k) && <button type="button" onClick={() => copy(k === 'Amount' ? String(o.totalKobo / 100) : v, k)} aria-label={`Copy ${k}`}><Copy size={14} className="text-slate-400" /></button>}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            {o.status === 'PENDING' && o.reservedUntil && <p className="text-xs text-slate-500 mt-3 flex items-center gap-1"><Clock size={12} /> Items reserved for <Countdown until={o.reservedUntil} />. Please pay before then.</p>}
                        </div>
                        <div className="border border-slate-200 rounded-xl p-5">
                            <h2 className="font-semibold text-lg">2. Send us your receipt</h2>
                            <form onSubmit={upload} className="mt-4 space-y-3">
                                <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 rounded-lg p-5 cursor-pointer hover:bg-slate-50 text-sm text-slate-600">
                                    <Upload size={22} />
                                    {file ? <span className="font-medium text-slate-800 text-center break-all">{file.name}</span> : <span>Tap to choose receipt (JPG, PNG or PDF, max 4 MB)</span>}
                                    <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                                </label>
                                <input value={sender} onChange={(e) => setSender(e.target.value)} placeholder="Name on the sending account (optional)" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                                <button disabled={uploading} className="w-full bg-slate-800 text-white py-3 rounded-full text-sm disabled:opacity-60">{uploading ? 'Uploading…' : 'Upload receipt'}</button>
                            </form>
                            <div className="flex items-center gap-3 my-4 text-xs text-slate-400"><span className="h-px bg-slate-200 flex-1" />or<span className="h-px bg-slate-200 flex-1" /></div>
                            <a href={waLink(whatsappNumber, waMsg)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full bg-[#25D366] text-white py-3 rounded-full text-sm font-medium">Send receipt on WhatsApp</a>
                            <p className="text-[11px] text-slate-500 mt-2 text-center">WhatsApp opens with your order details filled in — attach your receipt screenshot and send.</p>
                            {o.receipts.length > 0 && (
                                <ul className="mt-4 space-y-1 text-xs">
                                    {o.receipts.map((r) => <li key={r.id} className="flex items-center gap-2"><FileText size={12} /> Receipt uploaded {new Date(r.createdAt).toLocaleString('en-NG', { dateStyle: 'short', timeStyle: 'short' })} — <span className={r.status === 'REJECTED' ? 'text-red-600' : r.status === 'ACCEPTED' ? 'text-green-700' : 'text-amber-700'}>{r.status === 'PENDING' ? 'being checked' : r.status.toLowerCase()}</span>{r.reviewNote ? ` (${r.reviewNote})` : ''}</li>)}
                                </ul>
                            )}
                        </div>
                    </section>
                )}

                {!['CANCELLED'].includes(o.status) && (
                    <section className="border border-slate-200 rounded-xl p-5">
                        <h2 className="font-semibold mb-5">Order progress</h2>
                        <ol className="grid grid-cols-3 sm:grid-cols-6 gap-y-5">
                            {STEPS.map(([s, label], i) => {
                                const done = stepIndex >= i || ['RETURNED', 'REFUNDED'].includes(o.status)
                                return (
                                    <li key={s} className="flex flex-col items-center text-center text-xs gap-2">
                                        <span className={`size-8 rounded-full grid place-items-center ${done ? 'bg-green-600 text-white' : 'bg-slate-100 text-slate-400'}`}>{i === 5 ? <PackageCheck size={16} /> : i === 4 ? <Truck size={16} /> : i + 1}</span>
                                        <span className={done ? 'text-slate-800' : 'text-slate-400'}>{label}</span>
                                    </li>
                                )
                            })}
                        </ol>
                        {o.trackingRef && <p className="text-sm mt-5">Delivery tracking reference: <b>{o.trackingRef}</b></p>}
                        <ul className="mt-5 space-y-2 text-sm border-t border-slate-100 pt-4">
                            {o.events.slice().reverse().map((e, i) => <li key={i} className="flex gap-3"><span className="text-slate-400 w-36 shrink-0">{new Date(e.createdAt).toLocaleString('en-NG', { dateStyle: 'short', timeStyle: 'short' })}</span><span className="text-slate-700">{e.note || e.toStatus?.replace(/_/g, ' ').toLowerCase()}</span></li>)}
                        </ul>
                    </section>
                )}

                <section className="grid md:grid-cols-[1fr_300px] gap-5">
                    <div className="border border-slate-200 rounded-xl p-5">
                        <h2 className="font-semibold mb-3">Items</h2>
                        <div className="divide-y divide-slate-100">
                            {o.items.map((i) => (
                                <div key={i.id} className="flex gap-3 py-3 items-center">
                                    <div className="relative size-14 bg-slate-100 rounded shrink-0">{i.image && <Image src={i.image} alt="" fill sizes="56px" className="object-contain p-1" />}</div>
                                    <div className="flex-1 min-w-0 text-sm"><Link href={`/p/${i.slug}`} className="line-clamp-1">{i.productName}</Link><p className="text-xs text-slate-500">{i.variantName} × {i.quantity}</p>
                                        {o.status === 'DELIVERED' && !o.reviewedProductIds.includes(i.productId) && <button onClick={() => setReview({ productId: i.productId, name: i.productName, rating: 5 })} className="text-xs text-green-700 underline mt-1">Write a review</button>}
                                    </div>
                                    <p className="text-sm font-medium">{naira(i.lineTotalKobo)}</p>
                                </div>
                            ))}
                        </div>
                        <dl className="text-sm space-y-1.5 mt-3 border-t border-slate-100 pt-3">
                            <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{naira(o.subtotalKobo)}</dd></div>
                            {o.discountKobo > 0 && <div className="flex justify-between text-green-700"><dt>Discount {o.couponCode ? `(${o.couponCode})` : ''}</dt><dd>-{naira(o.discountKobo)}</dd></div>}
                            <div className="flex justify-between"><dt className="text-slate-500">Delivery</dt><dd>{o.deliveryFeeKobo ? naira(o.deliveryFeeKobo) : 'Free'}</dd></div>
                            <div className="flex justify-between font-semibold text-base"><dt>Total</dt><dd>{naira(o.totalKobo)}</dd></div>
                        </dl>
                    </div>
                    <div className="border border-slate-200 rounded-xl p-5 text-sm space-y-1">
                        <h2 className="font-semibold mb-2">{o.deliveryMethod === 'PICKUP' ? 'Pickup' : 'Delivery address'}</h2>
                        <p>{o.customerName}</p><p>{o.customerPhone}</p>
                        {o.deliveryMethod === 'PICKUP' ? <p className="text-slate-500">Collect at our shop after payment is confirmed. Bring your order number.</p>
                            : <p className="text-slate-500">{o.shipAddress}, {o.shipCity}, {stateName(o.shipState)}</p>}
                        <a href={waLink(whatsappNumber, `Hello ICONIUM, I have a question about order ${o.number}.`)} target="_blank" rel="noopener noreferrer" className="inline-block mt-3 text-green-700">Need help? Chat on WhatsApp</a>
                    </div>
                </section>

                {review && (
                    <div className="fixed inset-0 z-50 bg-black/30 grid place-items-center p-4" role="dialog" aria-modal="true">
                        <form onSubmit={submitReview} className="bg-white rounded-xl p-6 w-full max-w-md space-y-3">
                            <h2 className="font-semibold">Review {review.name}</h2>
                            <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} onClick={() => setReview({ ...review, rating: n })} aria-label={`${n} stars`}><Star size={28} className={n <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} /></button>)}</div>
                            <input placeholder="Title (optional)" value={review.title || ''} onChange={(e) => setReview({ ...review, title: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                            <textarea placeholder="What did you like or dislike?" rows={4} value={review.body || ''} onChange={(e) => setReview({ ...review, body: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
                            <div className="flex gap-2 justify-end"><button type="button" onClick={() => setReview(null)} className="px-4 py-2 text-sm">Cancel</button><button className="px-5 py-2 text-sm bg-slate-800 text-white rounded-full">Submit review</button></div>
                        </form>
                    </div>
                )}
            </div>
        </div>
    )
}
