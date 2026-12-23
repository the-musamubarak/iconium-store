import Link from 'next/link'
import { SlidersHorizontal } from 'lucide-react'
import ProductGrid from './ProductGrid'
import SortSelect from './SortSelect'
import { listProducts, getNavCategories, getActiveBrands } from '@/lib/server/services/catalog'

const qs = (base, params, patch) => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...params, ...patch })) if (v !== undefined && v !== null && v !== '' && !(k === 'page' && Number(v) === 1)) p.set(k, v)
    const s = p.toString()
    return s ? `${base}?${s}` : base
}

/** Shared product listing (shop, category, brand). `fixed` = filter imposed by the route, e.g. { category: 'smartphones' } */
export default async function Listing({ basePath, searchParams, fixed = {}, heading, intro, breadcrumbs }) {
    const sp = Object.fromEntries(Object.entries(searchParams || {}).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]))
    const params = { q: sp.q, category: sp.category, brand: sp.brand, min: sp.min, max: sp.max, sort: sp.sort, inStock: sp.inStock, page: sp.page }
    const filters = { ...params, ...fixed }
    const [data, categories, brands] = await Promise.all([
        listProducts({ ...filters, inStock: filters.inStock === '1', page: Number(filters.page) || 1, perPage: 24 }),
        getNavCategories(), getActiveBrands({ category: filters.category }),
    ])
    const link = (patch) => qs(basePath, params, { ...patch, page: undefined })
    const active = (k, v) => (filters[k] || '') === (v || '')
    const FilterPanel = () => (
        <div className="space-y-7 text-sm">
            {!fixed.category && (
                <div>
                    <h3 className="font-medium text-slate-800 mb-3">Category</h3>
                    <ul className="space-y-1.5">
                        <li><Link href={link({ category: undefined })} className={active('category', '') ? 'text-green-700 font-medium' : 'text-slate-600 hover:text-slate-900'}>All categories</Link></li>
                        {categories.filter((c) => !c.parentId).map((c) => <li key={c.id}><Link href={link({ category: c.slug })} className={active('category', c.slug) ? 'text-green-700 font-medium' : 'text-slate-600 hover:text-slate-900'}>{c.name}</Link></li>)}
                    </ul>
                </div>
            )}
            {!fixed.brand && (
                <div>
                    <h3 className="font-medium text-slate-800 mb-3">Brand</h3>
                    <ul className="space-y-1.5 max-h-64 overflow-auto pr-2">
                        <li><Link href={link({ brand: undefined })} className={active('brand', '') ? 'text-green-700 font-medium' : 'text-slate-600 hover:text-slate-900'}>All brands</Link></li>
                        {brands.filter((b) => b.product_count > 0).map((b) => <li key={b.id}><Link href={link({ brand: b.slug })} className={active('brand', b.slug) ? 'text-green-700 font-medium' : 'text-slate-600 hover:text-slate-900'}>{b.name} <span className="text-slate-400">({b.product_count})</span></Link></li>)}
                    </ul>
                </div>
            )}
            <form action={basePath} className="space-y-3">
                <h3 className="font-medium text-slate-800">Price (₦)</h3>
                {Object.entries(params).filter(([k, v]) => v && !['min', 'max', 'page'].includes(k)).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
                <div className="flex items-center gap-2">
                    <input name="min" type="number" min="0" defaultValue={params.min} placeholder="Min" className="w-full border border-slate-300 rounded px-2 py-1.5" aria-label="Minimum price" />
                    <span className="text-slate-400">–</span>
                    <input name="max" type="number" min="0" defaultValue={params.max} placeholder="Max" className="w-full border border-slate-300 rounded px-2 py-1.5" aria-label="Maximum price" />
                </div>
                <label className="flex items-center gap-2 text-slate-600"><input type="checkbox" name="inStock" value="1" defaultChecked={params.inStock === '1'} className="accent-green-600" /> In stock only</label>
                <button className="w-full bg-slate-800 text-white rounded py-2 hover:bg-slate-900">Apply</button>
                {(params.min || params.max || params.inStock) && <Link href={link({ min: undefined, max: undefined, inStock: undefined })} className="block text-center text-xs text-slate-500 underline">Clear price filters</Link>}
            </form>
        </div>
    )
    return (
        <div className="mx-6">
            <div className="max-w-7xl mx-auto">
                {breadcrumbs}
                <div className="flex flex-wrap items-end justify-between gap-4 my-6">
                    <div>
                        <h1 className="text-2xl text-slate-800 font-semibold">{heading}</h1>
                        {intro && <p className="text-sm text-slate-500 mt-1 max-w-2xl">{intro}</p>}
                        <p className="text-sm text-slate-500 mt-1">{data.total} product{data.total === 1 ? '' : 's'}{params.q ? <> for “<b>{params.q}</b>”</> : null}</p>
                    </div>
                    <SortSelect value={params.sort || 'newest'} />
                </div>
                <div className="flex gap-8">
                    <aside className="hidden lg:block w-56 shrink-0"><FilterPanel /></aside>
                    <div className="flex-1 min-w-0">
                        <details className="lg:hidden mb-4 border border-slate-200 rounded-lg">
                            <summary className="px-4 py-3 flex items-center gap-2 text-sm font-medium cursor-pointer"><SlidersHorizontal size={16} /> Filters</summary>
                            <div className="px-4 pb-4"><FilterPanel /></div>
                        </details>
                        <ProductGrid products={data.items} priorityCount={4} />
                        {data.pages > 1 && (
                            <nav className="flex justify-center gap-2 mt-10" aria-label="Pagination">
                                {Array.from({ length: data.pages }, (_, i) => i + 1).map((n) => (
                                    <Link key={n} href={qs(basePath, params, { page: n })} aria-current={n === data.page ? 'page' : undefined}
                                        className={`min-w-9 h-9 px-3 grid place-items-center rounded-md border text-sm ${n === data.page ? 'bg-slate-800 text-white border-slate-800' : 'border-slate-300 text-slate-600 hover:bg-slate-100'}`}>{n}</Link>
                                ))}
                            </nav>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

export function hasFilters(searchParams) {
    return ['q', 'min', 'max', 'sort', 'inStock', 'brand', 'category'].some((k) => searchParams?.[k])
}
