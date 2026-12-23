'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Minus, Plus, Trash2Icon, AlertTriangle, ShoppingBag } from 'lucide-react'
import { naira } from '@/lib/money'
import { api } from '@/lib/client/api'
import { removeFromCart, setQuantity } from '@/lib/features/cart/cartSlice'

/** Load current DB prices & stock for the cart contents. */
export function useCartLines() {
    const { items, hydrated } = useSelector((s) => s.cart)
    const [lines, setLines] = useState(null)
    const ids = Object.keys(items).sort().join(',')
    useEffect(() => {
        if (!hydrated) return
        if (!ids) { setLines([]); return }
        let cancelled = false
        api('cart/price', { method: 'POST', body: { items: ids.split(',').map((variantId) => ({ variantId })) } })
            .then((rows) => { if (!cancelled) setLines(rows) }).catch(() => { if (!cancelled) setLines([]) })
        return () => { cancelled = true }
    }, [ids, hydrated])
    const merged = (lines || []).filter((l) => items[l.variantId]).map((l) => ({ ...l, quantity: items[l.variantId] }))
    return { lines: merged, loading: !hydrated || lines === null, items }
}

export default function CartView() {
    const dispatch = useDispatch()
    const { lines, loading } = useCartLines()
    const ok = lines.filter((l) => l.purchasable && l.quantity <= l.available)
    const subtotal = ok.reduce((s, l) => s + l.priceKobo * l.quantity, 0)
    const issues = lines.filter((l) => !l.purchasable || l.quantity > l.available)

    if (loading) return <div className="min-h-[60vh] grid place-items-center text-slate-400">Loading your cart…</div>
    if (!lines.length) return (
        <div className="min-h-[60vh] mx-6 flex flex-col items-center justify-center text-slate-500 gap-4">
            <ShoppingBag size={48} className="text-slate-300" />
            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-400">Your cart is empty</h1>
            <Link href="/shop" className="bg-slate-800 text-white px-8 py-3 rounded-full">Start shopping</Link>
        </div>
    )
    return (
        <div className="mx-6 text-slate-800">
            <div className="max-w-7xl mx-auto">
                <h1 className="text-2xl font-semibold my-6">My Cart <span className="text-slate-400 text-base font-normal">({lines.reduce((s, l) => s + l.quantity, 0)} items)</span></h1>
                <div className="flex items-start gap-8 max-lg:flex-col">
                    <div className="w-full flex-1 divide-y divide-slate-200 border-y border-slate-200">
                        {lines.map((l) => {
                            const problem = !l.purchasable ? (l.available <= 0 ? 'Out of stock' : 'No longer available') : l.quantity > l.available ? `Only ${l.available} available` : null
                            return (
                                <div key={l.variantId} className="flex gap-4 py-4">
                                    <Link href={`/p/${l.slug}`} className="relative size-20 sm:size-24 shrink-0 bg-slate-100 rounded-lg">{l.image && <Image src={l.image} alt={l.name} fill sizes="96px" className="object-contain p-2" />}</Link>
                                    <div className="flex-1 min-w-0">
                                        <Link href={`/p/${l.slug}`} className="font-medium line-clamp-2">{l.name}</Link>
                                        <p className="text-xs text-slate-500">{l.variantName}</p>
                                        <p className="mt-1 font-semibold">{naira(l.priceKobo)}</p>
                                        {problem && <p className="text-xs text-red-600 flex items-center gap-1 mt-1"><AlertTriangle size={12} /> {problem}</p>}
                                    </div>
                                    <div className="flex flex-col items-end justify-between gap-2">
                                        <button onClick={() => dispatch(removeFromCart({ variantId: l.variantId }))} className="text-red-500 hover:bg-red-50 p-2 rounded-full" aria-label={`Remove ${l.name}`}><Trash2Icon size={18} /></button>
                                        <div className="flex items-center border border-slate-300 rounded-full">
                                            <button className="p-2" aria-label="Decrease" onClick={() => dispatch(setQuantity({ variantId: l.variantId, quantity: l.quantity - 1 }))}><Minus size={14} /></button>
                                            <span className="w-7 text-center text-sm">{l.quantity}</span>
                                            <button className="p-2" aria-label="Increase" disabled={l.quantity >= l.available} onClick={() => dispatch(setQuantity({ variantId: l.variantId, quantity: Math.min(l.quantity + 1, l.available) }))}><Plus size={14} /></button>
                                        </div>
                                        <p className="text-sm text-slate-600">{naira(l.priceKobo * l.quantity)}</p>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                    <div className="w-full lg:max-w-sm bg-slate-50/50 border border-slate-200 rounded-xl p-6 text-sm">
                        <h2 className="text-xl font-medium text-slate-700">Order summary</h2>
                        <div className="flex justify-between mt-4"><span className="text-slate-500">Subtotal</span><span className="font-medium">{naira(subtotal)}</span></div>
                        <div className="flex justify-between mt-2"><span className="text-slate-500">Delivery</span><span className="text-slate-500">Calculated at checkout</span></div>
                        <div className="flex justify-between mt-4 pt-4 border-t border-slate-200 text-base"><span>Total</span><span className="font-semibold">{naira(subtotal)}</span></div>
                        {issues.length > 0 && <p className="mt-4 text-xs text-red-600">Some items need attention — remove or reduce them to continue.</p>}
                        <Link href={issues.length || !ok.length ? '#' : '/checkout'} aria-disabled={issues.length > 0} className={`block text-center w-full mt-5 py-3 rounded-full text-white ${issues.length || !ok.length ? 'bg-slate-300 pointer-events-none' : 'bg-slate-800 hover:bg-slate-900'}`}>Proceed to checkout</Link>
                        <p className="text-xs text-slate-500 mt-3 text-center">Pay by bank transfer • Upload receipt • We confirm & deliver</p>
                    </div>
                </div>
            </div>
        </div>
    )
}
