'use client'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

const OPTIONS = [['newest', 'Newest arrivals'], ['popular', 'Popularity'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['discount', 'Biggest discount'], ['rating', 'Product rating']]

export default function SortSelect({ value }) {
    const router = useRouter(), pathname = usePathname(), params = useSearchParams()
    const change = (e) => {
        const p = new URLSearchParams(params.toString())
        p.set('sort', e.target.value); p.delete('page')
        router.push(`${pathname}?${p.toString()}`)
    }
    return (
        <label className="text-sm text-slate-600 flex items-center gap-2">Sort by
            <select value={value} onChange={change} className="border border-slate-300 rounded-full px-3 py-1.5 bg-white">{OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
    )
}
