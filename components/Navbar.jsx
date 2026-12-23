'use client'
import { Heart, Menu, Search, ShoppingCart, X, PackageSearch, Loader2, LayoutGrid } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import Logo from './Logo'
import { selectCartCount } from '@/lib/features/cart/cartSlice'
import { naira } from '@/lib/money'
import { startNavProgress } from './NavProgress'

// Search box with live suggestions: matching categories and up to 6 products appear as you type.
const suggestCache = new Map()
function SearchForm({ className = '', autoFocus = false, onDone, categories = [] }) {
    const router = useRouter()
    const params = useSearchParams()
    const [q, setQ] = useState(params.get('q') || '')
    const [open, setOpen] = useState(false)
    const [items, setItems] = useState([])
    const [total, setTotal] = useState(0)
    const [loading, setLoading] = useState(false)
    const [active, setActive] = useState(-1)
    const boxRef = useRef(null)
    const term = q.trim()

    // Keep the box in step with the URL (e.g. after going back).
    useEffect(() => { setQ(params.get('q') || '') }, [params])

    useEffect(() => {
        setActive(-1)
        if (term.length < 2) { setItems([]); setTotal(0); setLoading(false); return }
        const key = term.toLowerCase()
        if (suggestCache.has(key)) { const c = suggestCache.get(key); setItems(c.items); setTotal(c.total); setLoading(false); return }
        setLoading(true)
        const ctrl = new AbortController()
        const t = setTimeout(async () => {
            try {
                const r = await fetch(`/api/v1/products?q=${encodeURIComponent(term)}&perPage=6`, { signal: ctrl.signal })
                const j = await r.json()
                const res = { items: j.data?.items || [], total: j.data?.total || 0 }
                suggestCache.set(key, res)
                if (suggestCache.size > 50) suggestCache.delete(suggestCache.keys().next().value)
                setItems(res.items); setTotal(res.total)
            } catch (e) { if (e.name !== 'AbortError') setItems([]) }
            finally { if (!ctrl.signal.aborted) setLoading(false) }
        }, 180)
        return () => { clearTimeout(t); ctrl.abort() }
    }, [term])

    // Close when clicking elsewhere.
    useEffect(() => {
        const h = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false) }
        document.addEventListener('mousedown', h)
        return () => document.removeEventListener('mousedown', h)
    }, [])

    const cats = term.length >= 2 ? categories.filter((c) => c.name.toLowerCase().includes(term.toLowerCase())).slice(0, 3) : []
    const options = [
        ...cats.map((c) => ({ key: `c-${c.id}`, href: `/c/${c.slug}`, kind: 'cat', c })),
        ...items.map((p) => ({ key: `p-${p.id}`, href: `/p/${p.slug}`, kind: 'prod', p })),
        ...(term.length >= 2 ? [{ key: 'all', href: `/shop?q=${encodeURIComponent(term)}`, kind: 'all' }] : []),
    ]
    const go = (href) => { setOpen(false); startNavProgress(); router.push(href); onDone?.() }
    const submit = (e) => {
        e.preventDefault()
        if (active >= 0 && options[active]) return go(options[active].href)
        go(term ? `/shop?q=${encodeURIComponent(term)}` : '/shop')
    }
    const onKey = (e) => {
        if (!open || !options.length) return
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % options.length) }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i <= 0 ? options.length - 1 : i - 1)) }
        else if (e.key === 'Escape') setOpen(false)
    }
    const show = open && term.length >= 2

    return (
        <div ref={boxRef} className={`relative ${className}`}>
            <form onSubmit={submit} role="search" className="flex items-center text-sm gap-2 bg-slate-100 px-4 py-3 rounded-full">
                <Search size={18} className="text-slate-600 shrink-0" />
                <input aria-label="Search products" autoFocus={autoFocus} className="w-full bg-transparent outline-none placeholder-slate-600" type="search" placeholder="Search phones, earbuds, chargers…"
                    value={q} onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} onKeyDown={onKey}
                    role="combobox" aria-expanded={show} aria-controls="search-suggestions" aria-autocomplete="list" autoComplete="off" />
                {loading && <Loader2 size={16} className="animate-spin text-slate-400 shrink-0" />}
            </form>
            {show && (
                <div id="search-suggestions" role="listbox" className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden text-sm min-w-72">
                    {options.map((o, i) => (
                        <Link key={o.key} href={o.href} role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)}
                            onClick={(e) => { e.preventDefault(); go(o.href) }}
                            className={`flex items-center gap-3 px-4 py-2.5 ${i === active ? 'bg-slate-100' : ''} ${o.kind === 'all' ? 'border-t border-slate-100 text-green-700 font-medium' : ''}`}>
                            {o.kind === 'cat' && <><span className="size-9 grid place-items-center rounded-lg bg-green-50 text-green-700 shrink-0"><LayoutGrid size={16} /></span><span><span className="text-slate-800">{o.c.name}</span><span className="block text-xs text-slate-500">Category</span></span></>}
                            {o.kind === 'prod' && <>
                                <span className="relative size-9 rounded-lg bg-slate-50 overflow-hidden shrink-0">{o.p.images?.[0] && <Image src={o.p.images[0]} alt="" fill sizes="36px" className="object-contain" />}</span>
                                <span className="min-w-0 flex-1"><span className="block text-slate-800 truncate">{o.p.name}</span><span className="block text-xs text-slate-500">{o.p.category}{o.p.available > 0 ? '' : ' · Out of stock'}</span></span>
                                <span className="text-slate-900 font-medium whitespace-nowrap">{naira(o.p.priceKobo)}</span>
                            </>}
                            {o.kind === 'all' && <><Search size={15} /> {total > 0 ? `See all ${total} result${total === 1 ? '' : 's'} for “${term}”` : `Search for “${term}”`}</>}
                        </Link>
                    ))}
                    {!loading && !items.length && !cats.length && <p className="px-4 py-3 text-slate-500">No products match “{term}” yet.</p>}
                </div>
            )}
        </div>
    )
}

export default function Navbar({ categories = [] }) {
    const cartCount = useSelector(selectCartCount)
    const wishCount = useSelector((s) => s.wishlist.slugs.length)
    const [open, setOpen] = useState(false)
    const pathname = usePathname()
    useEffect(() => setOpen(false), [pathname])
    const links = [['/', 'Home'], ['/shop', 'Shop'], ['/about', 'About'], ['/contact', 'Contact']]

    return (
        <nav className="relative bg-white z-30">
            <div className="mx-6">
                <div className="flex items-center justify-between max-w-7xl mx-auto py-4 gap-4">
                    <Logo />
                    <div className="hidden md:flex items-center gap-4 lg:gap-8 text-slate-600">
                        {links.map(([href, label]) => <Link key={href} href={href} className={pathname === href ? 'text-slate-900 font-medium' : 'hover:text-slate-900'}>{label}</Link>)}
                        <Suspense fallback={<div className="hidden xl:block w-xs" />}><SearchForm className="hidden xl:block w-xs" categories={categories} /></Suspense>
                        <Link href="/wishlist" className="relative flex items-center gap-2" aria-label="Wishlist">
                            <Heart size={18} />
                            {wishCount > 0 && <span className="absolute -top-1.5 left-3 text-[9px] text-white bg-rose-500 min-w-3.5 h-3.5 px-1 rounded-full grid place-items-center">{wishCount}</span>}
                        </Link>
                        <Link href="/cart" className="relative flex items-center gap-2">
                            <ShoppingCart size={18} /> Cart
                            <span className="absolute -top-1.5 left-3 text-[9px] text-white bg-slate-600 min-w-3.5 h-3.5 px-1 rounded-full grid place-items-center" suppressHydrationWarning>{cartCount}</span>
                        </Link>
                        <Link href="/track" className="px-6 py-2 bg-indigo-500 hover:bg-indigo-600 transition text-white rounded-full whitespace-nowrap">Track Order</Link>
                    </div>
                    <div className="md:hidden flex items-center gap-4 text-slate-700">
                        <Link href="/cart" className="relative" aria-label="Cart">
                            <ShoppingCart size={22} />
                            <span className="absolute -top-2 -right-2 text-[9px] text-white bg-slate-600 min-w-4 h-4 px-1 rounded-full grid place-items-center" suppressHydrationWarning>{cartCount}</span>
                        </Link>
                        <button onClick={() => setOpen((v) => !v)} aria-label="Menu" aria-expanded={open}>{open ? <X size={24} /> : <Menu size={24} />}</button>
                    </div>
                </div>
                <div className="md:hidden max-w-7xl mx-auto pb-3"><Suspense><SearchForm categories={categories} /></Suspense></div>
                <div className="hidden xl:hidden md:block max-w-7xl mx-auto pb-3"><Suspense><SearchForm categories={categories} /></Suspense></div>
            </div>
            {open && (
                <div className="md:hidden absolute inset-x-0 top-full bg-white border-t border-slate-200 shadow-lg px-6 py-4 space-y-1 text-slate-700">
                    {links.map(([href, label]) => <Link key={href} href={href} className="block py-2">{label}</Link>)}
                    <Link href="/wishlist" className="flex items-center gap-2 py-2"><Heart size={16} /> Wishlist ({wishCount})</Link>
                    <Link href="/track" className="flex items-center gap-2 py-2"><PackageSearch size={16} /> Track my order</Link>
                    <p className="pt-3 text-xs uppercase tracking-wide text-slate-400">Categories</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                        {categories.map((c) => <Link key={c.id} href={`/c/${c.slug}`} className="px-3 py-1.5 bg-slate-100 rounded-full text-sm">{c.name}</Link>)}
                    </div>
                </div>
            )}
            <hr className="border-gray-300" />
        </nav>
    )
}
