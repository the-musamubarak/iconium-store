'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useDispatch } from 'react-redux'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { CreditCard, Landmark, Lock, Store, Truck } from 'lucide-react'
import { naira } from '@/lib/money'
import { NG_STATES } from '@/lib/ng'
import { api } from '@/lib/client/api'
import { clearCart, setQuantity } from '@/lib/features/cart/cartSlice'
import { useCartLines } from './CartView'

const field = 'w-full border border-slate-300 rounded-lg px-3 py-2.5 outline-none focus:border-slate-600 bg-white'
const FORM_KEY = 'iconium.checkout.v1'

export default function CheckoutView({ pickupEnabled, pickupAddress, storeAddress, reservationHours, paystack }) {
    const router = useRouter()
    const dispatch = useDispatch()
    const { lines, loading } = useCartLines()
    const [f, setF] = useState({ customerName: '', customerPhone: '', customerEmail: '', deliveryMethod: 'DELIVERY', shipState: '', shipCity: '', shipAddress: '', shipLandmark: '', customerNote: '', couponCode: '', paymentMethod: paystack ? 'PAYSTACK' : 'BANK_TRANSFER' })
    const [coupon, setCoupon] = useState('')
    const [quote, setQuote] = useState(null)
    const [errors, setErrors] = useState({})
    const [busy, setBusy] = useState(false)
    const idem = useRef(null)

    useEffect(() => { try { const saved = JSON.parse(localStorage.getItem(FORM_KEY) || 'null'); if (saved) setF((x) => ({ ...x, ...saved, couponCode: '', paymentMethod: x.paymentMethod })) } catch {} }, [])
    const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: undefined })) }
    const items = useMemo(() => lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })), [lines])
    const itemsKey = JSON.stringify(items)

    useEffect(() => {
        if (!items.length) return
        const t = setTimeout(() => {
            api('checkout/quote', { method: 'POST', body: { items, deliveryMethod: f.deliveryMethod, shipState: f.shipState || null, couponCode: f.couponCode || null } })
                .then(setQuote).catch(() => {})
        }, 250)
        return () => clearTimeout(t)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [itemsKey, f.deliveryMethod, f.shipState, f.couponCode])

    useEffect(() => { if (quote?.couponError && f.couponCode) toast.error(quote.couponError) }, [quote?.couponError, f.couponCode])

    const placeOrder = async (e) => {
        e.preventDefault()
        if (busy) return
        setBusy(true); setErrors({})
        idem.current = idem.current || (crypto.randomUUID?.() || String(Date.now()) + Math.random())
        try {
            const { website, ...rest } = Object.fromEntries(new FormData(e.currentTarget))
            void rest
            const body = { ...f, items, website: website || undefined, couponCode: f.couponCode || null, customerEmail: f.customerEmail || null }
            const r = await api('checkout', { method: 'POST', body, headers: { 'Idempotency-Key': idem.current } })
            try { const { couponCode, customerNote, paymentMethod, ...keep } = f; void couponCode; void customerNote; void paymentMethod; localStorage.setItem(FORM_KEY, JSON.stringify(keep)) } catch {}
            dispatch(clearCart())
            if (f.paymentMethod === 'PAYSTACK') {
                try {
                    const p = await api(`orders/${r.number}/paystack`, { method: 'POST', body: { token: r.accessToken } })
                    window.location.href = p.authorizationUrl // leave the site for Paystack's secure page
                    return
                } catch (err) { toast.error(`Your order is saved, but we couldn't open Paystack: ${err.message}`) }
            }
            router.push(`/order/${r.number}?t=${r.accessToken}&new=1`)
        } catch (err) {
            idem.current = null
            if (err.code === 'VALIDATION_ERROR') setErrors(Object.fromEntries((err.details || []).map((d) => [d.path, d.message])))
            if (err.code === 'CART_CHANGED') (err.details?.problems || []).forEach((p) => { if (p.available !== undefined) dispatch(setQuantity({ variantId: p.variantId, quantity: p.available })) })
            toast.error(err.message)
        } finally { setBusy(false) }
    }

    if (loading) return <div className="min-h-[60vh] grid place-items-center text-slate-400">Loading…</div>
    if (!lines.length) return (
        <div className="min-h-[60vh] grid place-items-center text-center px-6"><div><h1 className="text-2xl font-semibold text-slate-400">Your cart is empty</h1><Link href="/shop" className="inline-block mt-4 bg-slate-800 text-white px-8 py-3 rounded-full">Shop now</Link></div></div>
    )
    const Err = ({ k }) => (errors[k] ? <p className="text-xs text-red-600 mt-1">{errors[k]}</p> : null)
    return (
        <div className="mx-6">
            <form onSubmit={placeOrder} className="max-w-7xl mx-auto grid lg:grid-cols-[1fr_380px] gap-8 my-6" noValidate>
                <div className="space-y-6">
                    <h1 className="text-2xl font-semibold">Checkout</h1>
                    <section className="border border-slate-200 rounded-xl p-5 space-y-4">
                        <h2 className="font-medium">1. Your details</h2>
                        <div className="grid sm:grid-cols-2 gap-4">
                            <label className="text-sm">Full name *<input className={field} value={f.customerName} onChange={set('customerName')} required autoComplete="name" /><Err k="customerName" /></label>
                            <label className="text-sm">Phone number (WhatsApp) *<input className={field} value={f.customerPhone} onChange={set('customerPhone')} required inputMode="tel" autoComplete="tel" placeholder="08012345678" /><Err k="customerPhone" /></label>
                            <label className="text-sm sm:col-span-2">{f.paymentMethod === 'PAYSTACK' ? 'Email * (Paystack sends your payment receipt here)' : 'Email (optional — for order updates)'}<input className={field} type="email" value={f.customerEmail} onChange={set('customerEmail')} autoComplete="email" /><Err k="customerEmail" /></label>
                        </div>
                        <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
                    </section>
                    <section className="border border-slate-200 rounded-xl p-5 space-y-4">
                        <h2 className="font-medium">2. Delivery</h2>
                        <div className="grid sm:grid-cols-2 gap-3">
                            <label className={`flex items-start gap-3 border rounded-lg p-3 cursor-pointer ${f.deliveryMethod === 'DELIVERY' ? 'border-slate-800 bg-slate-50' : 'border-slate-300'}`}>
                                <input type="radio" name="dm" checked={f.deliveryMethod === 'DELIVERY'} onChange={() => setF((x) => ({ ...x, deliveryMethod: 'DELIVERY' }))} className="mt-1 accent-slate-800" />
                                <span><span className="flex items-center gap-2 font-medium text-sm"><Truck size={16} /> Deliver to me</span><span className="text-xs text-slate-500">Nationwide — fee depends on your state</span></span>
                            </label>
                            {pickupEnabled && (
                                <label className={`flex items-start gap-3 border rounded-lg p-3 cursor-pointer ${f.deliveryMethod === 'PICKUP' ? 'border-slate-800 bg-slate-50' : 'border-slate-300'}`}>
                                    <input type="radio" name="dm" checked={f.deliveryMethod === 'PICKUP'} onChange={() => setF((x) => ({ ...x, deliveryMethod: 'PICKUP' }))} className="mt-1 accent-slate-800" />
                                    <span><span className="flex items-center gap-2 font-medium text-sm"><Store size={16} /> Pick up at our shop</span><span className="text-xs text-slate-500">Free • {pickupAddress || storeAddress}</span></span>
                                </label>
                            )}
                        </div>
                        {f.deliveryMethod === 'DELIVERY' && (
                            <div className="grid sm:grid-cols-2 gap-4">
                                <label className="text-sm">State *<select className={field} value={f.shipState} onChange={set('shipState')} required><option value="">Select state</option>{NG_STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}</select><Err k="shipState" /></label>
                                <label className="text-sm">City / Town *<input className={field} value={f.shipCity} onChange={set('shipCity')} autoComplete="address-level2" /><Err k="shipCity" /></label>
                                <label className="text-sm sm:col-span-2">Delivery address *<input className={field} value={f.shipAddress} onChange={set('shipAddress')} autoComplete="street-address" placeholder="House number, street, area" /><Err k="shipAddress" /></label>
                                <label className="text-sm sm:col-span-2">Nearest landmark (optional)<input className={field} value={f.shipLandmark} onChange={set('shipLandmark')} /></label>
                            </div>
                        )}
                        {quote?.deliveryError && <p className="text-sm text-red-600">{quote.deliveryError}</p>}
                        {quote?.zone && <p className="text-xs text-slate-500">Estimated delivery: {quote.zone.etaMinDays}–{quote.zone.etaMaxDays} working days after payment is confirmed.</p>}
                        <label className="text-sm block">Note for us (optional)<textarea className={field} rows={2} value={f.customerNote} onChange={set('customerNote')} /></label>
                    </section>
                    <section className="border border-slate-200 rounded-xl p-5 space-y-3">
                        <h2 className="font-medium">3. Payment</h2>
                        {paystack && (
                            <label className={`flex items-start gap-3 border rounded-lg p-3 cursor-pointer ${f.paymentMethod === 'PAYSTACK' ? 'border-slate-800 bg-slate-50' : 'border-slate-300'}`}>
                                <input type="radio" name="pm" checked={f.paymentMethod === 'PAYSTACK'} onChange={() => setF((x) => ({ ...x, paymentMethod: 'PAYSTACK' }))} className="mt-1 accent-slate-800" />
                                <span><span className="flex items-center gap-2 font-medium text-sm"><CreditCard size={16} /> Pay now — card, bank transfer or USSD (Paystack)
                                    {paystack.test && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">TEST MODE</span>}</span>
                                <span className="text-xs text-slate-500">Instant confirmation. You'll go to Paystack's secure page, then come back here.</span></span>
                            </label>
                        )}
                        <label className={`flex items-start gap-3 border rounded-lg p-3 cursor-pointer ${f.paymentMethod === 'BANK_TRANSFER' ? 'border-slate-800 bg-slate-50' : 'border-slate-300'}`}>
                            <input type="radio" name="pm" checked={f.paymentMethod === 'BANK_TRANSFER'} onChange={() => setF((x) => ({ ...x, paymentMethod: 'BANK_TRANSFER' }))} className="mt-1 accent-slate-800" />
                            <span><span className="flex items-center gap-2 font-medium text-sm"><Landmark size={16} /> Bank transfer to our account</span>
                            <span className="text-xs text-slate-500">After you place your order you'll see our bank details. Transfer the exact total, then upload your receipt or send it on WhatsApp. We hold your items for <b>{reservationHours} hours</b>.</span></span>
                        </label>
                    </section>
                </div>

                <aside className="lg:sticky lg:top-4 h-fit border border-slate-200 rounded-xl p-5 bg-slate-50/50 text-sm">
                    <h2 className="text-lg font-medium">Order summary</h2>
                    <div className="divide-y divide-slate-200 my-3">
                        {lines.map((l) => (
                            <div key={l.variantId} className="flex gap-3 py-3">
                                <div className="relative size-14 bg-white rounded border border-slate-200 shrink-0">{l.image && <Image src={l.image} alt="" fill sizes="56px" className="object-contain p-1" />}</div>
                                <div className="flex-1 min-w-0"><p className="line-clamp-1">{l.name}</p><p className="text-xs text-slate-500">{l.variantName} × {l.quantity}</p></div>
                                <p className="font-medium">{naira(l.priceKobo * l.quantity)}</p>
                            </div>
                        ))}
                    </div>
                    <div className="flex gap-2">
                        <input value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} placeholder="Coupon code" className="flex-1 border border-slate-300 rounded-lg px-3 py-2 bg-white min-w-0" aria-label="Coupon code" />
                        {f.couponCode ? <button type="button" onClick={() => { setF((x) => ({ ...x, couponCode: '' })); setCoupon('') }} className="px-3 rounded-lg border border-slate-300">Remove</button>
                            : <button type="button" onClick={() => coupon && setF((x) => ({ ...x, couponCode: coupon }))} className="px-4 rounded-lg bg-slate-700 text-white">Apply</button>}
                    </div>
                    {quote?.coupon && <p className="text-xs text-green-700 mt-2">✓ {quote.coupon.code} applied{quote.coupon.description ? ` — ${quote.coupon.description}` : ''}</p>}
                    <dl className="space-y-2 mt-4">
                        <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{naira(quote?.subtotalKobo ?? lines.reduce((s, l) => s + l.priceKobo * l.quantity, 0))}</dd></div>
                        {quote?.discountKobo > 0 && <div className="flex justify-between text-green-700"><dt>Discount</dt><dd>-{naira(quote.discountKobo)}</dd></div>}
                        <div className="flex justify-between"><dt className="text-slate-500">Delivery</dt><dd>{f.deliveryMethod === 'PICKUP' ? 'Free (pickup)' : f.shipState ? (quote?.deliveryFeeKobo ? naira(quote.deliveryFeeKobo) : quote?.deliveryError ? '—' : 'Free') : 'Select state'}</dd></div>
                        <div className="flex justify-between pt-3 border-t border-slate-200 text-base font-semibold"><dt>Total to pay</dt><dd>{naira(quote?.totalKobo ?? 0)}</dd></div>
                    </dl>
                    {quote?.problems?.length > 0 && <p className="text-xs text-red-600 mt-3">{quote.problems[0].message}. <Link href="/cart" className="underline">Update cart</Link></p>}
                    <button disabled={busy || !!quote?.problems?.length || !!quote?.deliveryError} className="w-full mt-5 bg-green-600 hover:bg-green-700 text-white py-3.5 rounded-full font-medium disabled:bg-slate-300 flex items-center justify-center gap-2">
                        <Lock size={16} /> {busy ? 'Placing order…' : f.paymentMethod === 'PAYSTACK' ? 'Place order & pay' : 'Place order'}
                    </button>
                    <p className="text-[11px] text-slate-500 mt-3 text-center">By placing your order you agree to our <Link href="/terms" className="underline">terms of sale</Link>.</p>
                </aside>
            </form>
        </div>
    )
}
