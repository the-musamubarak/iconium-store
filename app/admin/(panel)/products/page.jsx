import Link from 'next/link'
import Image from 'next/image'
import { PageHeader, Table, Td, Badge, Pagination, FilterBar, input, btn, fmtDate } from '@/components/admin/ui'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { adminListProducts, adminListCategories, adminListBrands } from '@/lib/server/services/catalog'
import { naira } from '@/lib/money'

export const metadata = { title: 'Products' }

export default async function ProductsPage({ searchParams }) {
    const user = await requireStaffPage('products.view')
    const sp = await searchParams
    const [data, cats, brands] = await Promise.all([adminListProducts({ ...sp, page: Number(sp.page) || 1 }), adminListCategories(), adminListBrands()])
    return (
        <div>
            <PageHeader title="Products" subtitle={`${data.total} product(s)`} actions={has(user, 'products.create') && <Link href="/admin/products/new" className={btn.primary}>+ Add product</Link>} />
            <FilterBar action="/admin/products">
                <input name="q" defaultValue={sp.q} placeholder="Name or SKU" className={`${input} w-56`} />
                <select name="status" defaultValue={sp.status || ''} className={`${input} w-36`}><option value="">Any status</option><option value="PUBLISHED">Published</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option></select>
                <select name="categoryId" defaultValue={sp.categoryId || ''} className={`${input} w-44`}><option value="">Any category</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <select name="brandId" defaultValue={sp.brandId || ''} className={`${input} w-40`}><option value="">Any brand</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
            </FilterBar>
            <Table head={['Product', 'Category', 'Price', 'Stock', 'Status', 'Updated']} empty="No products yet">
                {data.items.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                        <Td><Link href={`/admin/products/${p.id}`} className="flex items-center gap-3"><div className="relative size-11 bg-slate-100 rounded shrink-0">{p.image && <Image src={p.image} alt="" fill sizes="44px" className="object-contain p-1" />}</div><div><p className="font-medium text-slate-800">{p.name}</p><p className="text-xs text-slate-500">{p.brand || 'No brand'} · {p.variant_count} variant(s){p.is_featured ? ' · ★ featured' : ''}</p></div></Link></Td>
                        <Td>{p.category || '—'}</Td>
                        <Td>{p.min_price === p.max_price ? naira(p.min_price) : `${naira(p.min_price)} – ${naira(p.max_price)}`}</Td>
                        <Td><span className={p.on_hand - p.reserved <= 0 ? 'text-red-600 font-medium' : ''}>{p.on_hand - p.reserved}</span>{p.reserved > 0 && <span className="text-xs text-slate-500"> (+{p.reserved} reserved)</span>}</Td>
                        <Td><Badge value={p.status} /></Td>
                        <Td className="text-xs text-slate-500">{fmtDate(p.updated_at)}</Td>
                    </tr>
                ))}
            </Table>
            <Pagination page={data.page} pages={data.pages} basePath="/admin/products" params={{ q: sp.q, status: sp.status, categoryId: sp.categoryId, brandId: sp.brandId }} />
        </div>
    )
}
