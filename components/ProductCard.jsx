'use client'
import { Heart, Plus, Star, Flame, Truck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { naira } from '@/lib/money'
import { addToCart } from '@/lib/features/cart/cartSlice'
import { toggleWishlist } from '@/lib/features/wishlist/wishlistSlice'

/** Jumia-style compact product card. `product` comes from listProducts() (server). */
export default function ProductCard({ product, priority = false }) {
    const dispatch = useDispatch()
    const router = useRouter()
    const wished = useSelector((s) => s.wishlist.slugs.includes(product.slug))
    const [slide, setSlide] = useState(0)
    const track = useRef(null)
    const images = product.images?.length ? product.images : ['/seed/acc-case.png']
    const outOfStock = product.available <= 0
    const href = `/p/${product.slug}`

    const onScroll = () => {
        const el = track.current
        if (el) setSlide(Math.round(el.scrollLeft / el.clientWidth))
    }
    const goTo = (i, e) => { e.preventDefault(); e.stopPropagation(); track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' }) }
    const add = (e) => {
        e.preventDefault(); e.stopPropagation()
        if (outOfStock) return toast.error('Out of stock')
        if (product.variantCount > 1) { toast('Choose your preferred option', { icon: '👉' }); return router.push(href) }
        dispatch(addToCart({ variantId: product.variantId, quantity: 1, max: product.available }))
        toast.success('Added to cart')
    }
    const wish = (e) => {
        e.preventDefault(); e.stopPropagation()
        dispatch(toggleWishlist(product.slug))
        toast.success(wished ? 'Removed from wishlist' : 'Saved to wishlist')
    }

    return (
        <Link href={href} className="group relative flex flex-col bg-white rounded-lg border border-slate-200 hover:shadow-[0_2px_14px_rgba(15,23,42,0.12)] transition overflow-hidden">
            <div className="relative aspect-square bg-white">
                <div ref={track} onScroll={onScroll} className="flex h-full overflow-x-auto snap-x snap-mandatory no-scrollbar">
                    {images.map((src, i) => (
                        <div key={i} className="relative shrink-0 w-full h-full snap-center p-3">
                            <Image src={src} alt={i === 0 ? product.name : `${product.name} – image ${i + 1}`} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 300px"
                                className="object-contain p-2 group-hover:scale-105 transition duration-300" priority={priority && i === 0} />
                        </div>
                    ))}
                </div>
                <span className="absolute top-2 left-2 bg-[#E41E26] text-white text-[10px] sm:text-xs font-medium px-1.5 sm:px-2 py-1 rounded-sm flex items-center gap-1"><Truck size={12} /> <span className="sm:hidden">Nationwide</span><span className="hidden sm:inline">Nationwide Delivery</span></span>
                <button onClick={wish} aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'} aria-pressed={wished}
                    className="absolute top-2 right-2 size-8 rounded-full bg-white/90 grid place-items-center shadow-sm hover:scale-110 transition">
                    <Heart size={18} className={wished ? 'fill-rose-500 text-rose-500' : 'text-slate-700'} />
                </button>
                {images.length > 1 && (
                    <div className="absolute bottom-2 inset-x-0 flex justify-center gap-1.5">
                        {images.map((_, i) => (
                            <button key={i} onClick={(e) => goTo(i, e)} aria-label={`Show image ${i + 1}`} className={`h-1.5 rounded-full transition-all ${i === slide ? 'w-4 bg-slate-700' : 'w-1.5 bg-slate-300'}`} />
                        ))}
                    </div>
                )}
                {outOfStock && <div className="absolute inset-0 bg-white/60 grid place-items-center"><span className="bg-slate-800 text-white text-xs px-3 py-1 rounded-full">Out of stock</span></div>}
            </div>
            <div className="flex flex-col flex-1 px-3 pt-2 pb-3 border-t border-slate-100">
                <h3 className="text-[13px] sm:text-sm text-slate-700 leading-snug line-clamp-2 min-h-[2.6em]">{product.name}</h3>
                <div className="flex items-center gap-1 mt-1 text-xs text-slate-500 h-4">
                    {product.rating ? (<><Star size={13} className="fill-amber-400 text-amber-400" /><span className="text-slate-700">{product.rating}</span><span>({product.reviewCount})</span></>) : <span className="text-slate-400">No reviews yet</span>}
                </div>
                <p className="mt-1.5 text-lg sm:text-xl font-semibold text-slate-900">{naira(product.priceKobo)}</p>
                <div className="flex items-center gap-2 h-5">
                    {product.compareAtKobo && product.discount ? (<>
                        <span className="text-xs text-slate-400 line-through">{naira(product.compareAtKobo)}</span>
                        <span className="text-xs font-semibold text-white bg-green-700 px-1.5 py-0.5 rounded">-{product.discount}%</span>
                    </>) : null}
                </div>
                <div className="h-5 mt-1">
                    {product.lowStock && <span className="flex items-center gap-1 text-[11px] text-orange-600"><Flame size={12} /> Only {product.available} left</span>}
                    {outOfStock && <span className="text-[11px] text-slate-400">Out of stock</span>}
                </div>
                <div className="flex items-end justify-between mt-auto pt-2">
                    {product.isOfficialStore ? <span className="text-[11px] sm:text-xs font-medium text-blue-700 bg-blue-50 border border-blue-100 px-1.5 py-1 rounded">Official Store</span> : <span />}
                    <button onClick={add} disabled={outOfStock} aria-label={`Add ${product.name} to cart`}
                        className="size-10 rounded-full bg-slate-900 text-white grid place-items-center hover:bg-slate-700 active:scale-95 transition disabled:bg-slate-300">
                        <Plus size={22} />
                    </button>
                </div>
            </div>
        </Link>
    )
}
