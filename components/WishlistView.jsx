'use client'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import { Heart } from 'lucide-react'
import ProductGrid from './ProductGrid'

export default function WishlistView({ products }) {
    const slugs = useSelector((s) => s.wishlist.slugs)
    const list = slugs.map((s) => products.find((p) => p.slug === s)).filter(Boolean)
    return (
        <div className="mx-6"><div className="max-w-7xl mx-auto my-8">
            <h1 className="text-2xl font-semibold mb-6">My Wishlist</h1>
            {list.length ? <ProductGrid products={list} /> : (
                <div className="text-center py-20 text-slate-500"><Heart size={40} className="mx-auto text-slate-300" /><p className="mt-3">Tap the ♥ on any product to save it here.</p><Link href="/shop" className="inline-block mt-5 bg-slate-800 text-white px-8 py-3 rounded-full">Browse products</Link></div>
            )}
        </div></div>
    )
}
