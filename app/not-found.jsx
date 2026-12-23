import Link from 'next/link'
export const metadata = { title: 'Page not found' }
export default function NotFound() {
    return (
        <div className="min-h-[70vh] grid place-items-center px-6 text-center">
            <div>
                <p className="text-7xl font-semibold text-slate-200">404</p>
                <h1 className="text-2xl font-semibold text-slate-700 mt-2">We couldn't find that page</h1>
                <p className="text-slate-500 mt-2">It may have moved, or the product is no longer available.</p>
                <div className="flex gap-3 justify-center mt-6"><Link href="/" className="bg-slate-800 text-white px-6 py-3 rounded-full">Go home</Link><Link href="/shop" className="border border-slate-300 px-6 py-3 rounded-full">Browse products</Link></div>
            </div>
        </div>
    )
}
