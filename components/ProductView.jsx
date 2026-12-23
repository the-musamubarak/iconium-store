'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Heart, Minus, Plus, ShieldCheck, Star, Truck, Store, BadgeCheck, MessageCircle, Flame } from 'lucide-react'
import { naira } from '@/lib/money'
import { stateName } from '@/lib/ng'
import { waLink } from '@/lib/site'
import { addToCart } from '@/lib/features/cart/cartSlice'
import { toggleWishlist } from '@/lib/features/wishlist/wishlistSlice'

export default function ProductView({ product: p, zones, settings }) {
    const dispatch = useDispatch()
    const router = useRouter()
    const inCart = useSelector((s) => s.cart.items)
    const wished = useSelector((s) => s.wishlist.slugs.includes(p.slug))
    const firstAvailable = p.variants.find((v) => v.available > 0) || p.variants[0]
    const [variantId, setVariantId] = useState(firstAvailable?.id)
    const [img, setImg] = useState(0)
    const [qty, setQty] = useState(1)
    const [tab, setTab] = useState('description')
    const v = p.variants.find((x) => x.id === variantId) || firstAvailable
    const images = p.images.length ? p.images : [{ url: '/seed/acc-case.png', alt: p.name }]
    const maxQty = Math.max(0, Math.min(v?.available || 0, 20) - (inCart[v?.id] || 0))
    const specs = useMemo(() => [
        ...(p.brand ? [{ label: 'Brand', value: p.brand.name }] : []),
        ...Object.entries(v?.attributes || {}).filter(([, val]) => val).map(([k, val]) => ({ label: k.charAt(0).toUpperCase() + k.slice(1), value: val })),
        ...(p.specs || []), { label: 'SKU', value: v?.sku },
        { label: 'Warranty', value: p.warrantyText || (p.warrantyMonths ? `${p.warrantyMonths} months` : '7-day replacement for factory defects') },
    ], [p, v])

    const add = (buyNow = false) => {
        if (!v || v.available <= 0) return toast.error('This option is out of stock')
        if (maxQty <= 0) return toast.error(`You already have the maximum available (${v.available}) in your cart`)
        dispatch(addToCart({ variantId: v.id, quantity: Math.min(qty, maxQty), max: v.available }))
        if (buyNow) router.push('/checkout')
        else toast.success('Added to cart')
    }
    const waText = `Hello ICONIUM, I'm interested in ${p.name} (${v?.name}, SKU ${v?.sku}) at ${naira(v?.priceKobo)}. Is it available?`

    return (
        <div className="grid lg:grid-cols-2 gap-10 mt-6">
            {/* Gallery */}
            <div className="flex max-sm:flex-col-reverse gap-3">
                <div className="flex sm:flex-col gap-3 overflow-auto no-scrollbar">
                    {images.map((im, i) => (
                        <button key={i} onClick={() => setImg(i)} aria-label={`View image ${i + 1}`} className={`relative shrink-0 size-20 rounded-lg bg-slate-100 border-2 ${i === img ? 'border-slate-700' : 'border-transparent'}`}>
                            <Image src={im.url} alt="" fill sizes="80px" className="object-contain p-2" />
                        </button>
                    ))}
                </div>
                <div className="relative flex-1 aspect-square bg-slate-100 rounded-xl">
                    <Image src={images[img].url} alt={images[img].alt || p.name} fill priority sizes="(max-width: 1024px) 100vw, 600px" className="object-contain p-8" />
                    <button onClick={() => { dispatch(toggleWishlist(p.slug)); toast.success(wished ? 'Removed from wishlist' : 'Saved to wishlist') }} aria-label="Toggle wishlist"
                        className="absolute top-3 right-3 size-10 rounded-full bg-white grid place-items-center shadow"><Heart size={20} className={wished ? 'fill-rose-500 text-rose-500' : 'text-slate-700'} /></button>
                </div>
            </div>

            {/* Buy box */}
            <div>
                {p.brand && <Link href={`/b/${p.brand.slug}`} className="text-sm text-green-700 font-medium">{p.brand.name}</Link>}
                <h1 className="text-2xl sm:text-3xl font-semibold text-slate-800 mt-1">{p.name}</h1>
                <div className="flex flex-wrap items-center gap-3 mt-2 text-sm">
                    {p.rating.count > 0 ? <a href="#reviews" onClick={() => setTab('reviews')} className="flex items-center gap-1 text-slate-600"><Star size={16} className="fill-amber-400 text-amber-400" /> {p.rating.avg} ({p.rating.count} review{p.rating.count > 1 ? 's' : ''})</a> : <span className="text-slate-400">No reviews yet</span>}
                    {p.isOfficialStore && <span className="text-xs font-medium text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded flex items-center gap-1"><BadgeCheck size={13} /> Official Store</span>}
                </div>
                {p.shortDescription && <p className="text-slate-600 mt-3">{p.shortDescription}</p>}

                <div className="flex items-end gap-3 mt-5">
                    <p className="text-3xl font-semibold text-slate-900">{naira(v?.priceKobo)}</p>
                    {v?.compareAtKobo && v.discount ? (<><p className="text-lg text-slate-400 line-through">{naira(v.compareAtKobo)}</p><span className="text-sm font-semibold text-white bg-green-700 px-2 py-0.5 rounded mb-1">-{v.discount}%</span></>) : null}
                </div>
                <p className={`text-sm mt-1 ${v?.available > 0 ? (v.lowStock ? 'text-orange-600' : 'text-green-700') : 'text-slate-500'}`}>
                    {v?.available > 0 ? (v.lowStock ? <span className="flex items-center gap-1"><Flame size={14} /> Only {v.available} left in stock</span> : 'In stock') : 'Out of stock'}
                </p>

                {p.variants.length > 1 && (
                    <div className="mt-6">
                        <p className="text-sm font-medium text-slate-700 mb-2">Choose an option</p>
                        <div className="flex flex-wrap gap-2">
                            {p.variants.map((x) => (
                                <button key={x.id} onClick={() => { setVariantId(x.id); setQty(1) }} disabled={x.available <= 0}
                                    className={`text-left px-3 py-2 rounded-lg border text-sm transition ${x.id === v?.id ? 'border-slate-800 ring-1 ring-slate-800 bg-slate-50' : 'border-slate-300 hover:border-slate-500'} disabled:opacity-40 disabled:line-through`}>
                                    <span className="block text-slate-800">{x.name}</span>
                                    <span className="block text-xs text-slate-500">{naira(x.priceKobo)}{x.available <= 0 ? ' • sold out' : ''}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-3 mt-6">
                    <div className="flex items-center border border-slate-300 rounded-full">
                        <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-3" aria-label="Decrease quantity"><Minus size={16} /></button>
                        <span className="w-8 text-center" aria-live="polite">{qty}</span>
                        <button onClick={() => setQty((q) => Math.min(Math.max(maxQty, 1), q + 1))} className="p-3" aria-label="Increase quantity"><Plus size={16} /></button>
                    </div>
                    <button onClick={() => add(false)} disabled={!v || v.available <= 0} className="flex-1 min-w-40 bg-slate-800 text-white py-3.5 rounded-full hover:bg-slate-900 active:scale-95 transition disabled:bg-slate-300">Add to cart</button>
                    <button onClick={() => add(true)} disabled={!v || v.available <= 0} className="flex-1 min-w-40 bg-green-600 text-white py-3.5 rounded-full hover:bg-green-700 active:scale-95 transition disabled:bg-slate-300">Buy now</button>
                </div>
                <a href={waLink(settings.whatsappNumber, waText)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-green-700 mt-4"><MessageCircle size={16} /> Ask about this product on WhatsApp</a>

                <div className="mt-6 grid sm:grid-cols-2 gap-3 text-sm">
                    <div className="border border-slate-200 rounded-lg p-4">
                        <p className="flex items-center gap-2 font-medium text-slate-800"><Truck size={16} /> Delivery</p>
                        <p className="text-slate-500 mt-1">{settings.nationwideDeliveryText}</p>
                        <details className="mt-2"><summary className="text-slate-600 cursor-pointer">Delivery fees by region</summary>
                            <ul className="mt-2 space-y-1.5 text-slate-500">
                                {zones.map((z) => (
                                    <li key={z.id}><span className="text-slate-700">{z.name}</span>: {Number(z.feeKobo) ? naira(z.feeKobo) : 'Free'} · {z.etaMinDays}–{z.etaMaxDays} days{z.freeThresholdKobo ? ` · free over ${naira(z.freeThresholdKobo)}` : ''}
                                        <span className="block text-xs text-slate-400">{(z.states || []).map(stateName).join(', ')}</span></li>
                                ))}
                            </ul>
                        </details>
                        {settings.pickupEnabled && <p className="flex items-center gap-2 text-slate-500 mt-2"><Store size={14} /> Free pickup at our shop</p>}
                    </div>
                    <div className="border border-slate-200 rounded-lg p-4">
                        <p className="flex items-center gap-2 font-medium text-slate-800"><ShieldCheck size={16} /> Warranty</p>
                        <p className="text-slate-500 mt-1">{p.warrantyText || (p.warrantyMonths ? `${p.warrantyMonths}-month ICONIUM warranty` : '7-day replacement for factory defects')}</p>
                        {p.type === 'PHONE' && <p className="text-slate-500 mt-2">Your phone's IMEI is recorded on your receipt for warranty and security.</p>}
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="lg:col-span-2 mt-6" id="reviews">
                <div className="flex gap-6 border-b border-slate-200 text-sm">
                    {[['description', 'Description'], ['specs', 'Specifications'], ['reviews', `Reviews (${p.rating.count})`]].map(([k, l]) => (
                        <button key={k} onClick={() => setTab(k)} className={`py-3 -mb-px border-b-2 ${tab === k ? 'border-slate-800 text-slate-800 font-medium' : 'border-transparent text-slate-500'}`}>{l}</button>
                    ))}
                </div>
                <div className="py-6 max-w-3xl">
                    {tab === 'description' && <div className="text-slate-600 whitespace-pre-line leading-relaxed">{p.description || p.shortDescription || 'No description yet.'}</div>}
                    {tab === 'specs' && (
                        <table className="w-full text-sm"><tbody>
                            {specs.map((s, i) => <tr key={i} className="border-b border-slate-100"><th className="text-left font-normal text-slate-500 py-2.5 pr-6 w-48 align-top">{s.label}</th><td className="py-2.5 text-slate-800">{s.value}</td></tr>)}
                        </tbody></table>
                    )}
                    {tab === 'reviews' && (
                        p.reviews.length ? (
                            <div className="space-y-6">
                                <div className="flex items-center gap-6">
                                    <div><p className="text-4xl font-semibold">{p.rating.avg}</p><p className="text-sm text-slate-500">{p.rating.count} verified review{p.rating.count > 1 ? 's' : ''}</p></div>
                                    <div className="flex-1 max-w-xs space-y-1">{p.rating.breakdown.map((n, i) => (
                                        <div key={i} className="flex items-center gap-2 text-xs text-slate-500"><span className="w-3">{5 - i}</span><Star size={11} className="fill-amber-400 text-amber-400" /><div className="flex-1 h-1.5 bg-slate-100 rounded"><div className="h-full bg-amber-400 rounded" style={{ width: `${p.rating.count ? (n / p.rating.count) * 100 : 0}%` }} /></div><span className="w-5 text-right">{n}</span></div>
                                    ))}</div>
                                </div>
                                {p.reviews.map((r) => (
                                    <div key={r.id} className="border-b border-slate-100 pb-4">
                                        <div className="flex">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={14} className={i < r.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}</div>
                                        {r.title && <p className="font-medium text-slate-800 mt-1">{r.title}</p>}
                                        {r.body && <p className="text-slate-600 text-sm mt-1">{r.body}</p>}
                                        <p className="text-xs text-slate-400 mt-2">{r.customerName} · {new Date(r.createdAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}{r.verified ? ' · Verified purchase' : ''}</p>
                                    </div>
                                ))}
                            </div>
                        ) : <p className="text-slate-500 text-sm">No reviews yet. Customers can review this product from their order page after delivery.</p>
                    )}
                </div>
            </div>
        </div>
    )
}
