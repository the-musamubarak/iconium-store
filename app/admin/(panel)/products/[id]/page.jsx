import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PageHeader, btn } from '@/components/admin/ui'
import ProductForm from '@/components/admin/ProductForm'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { adminGetProduct, adminListCategories, adminListBrands } from '@/lib/server/services/catalog'
import { AppError } from '@/lib/server/errors'
export const metadata = { title: 'Edit product' }
export default async function EditProduct({ params }) {
    const user = await requireStaffPage('products.view')
    const { id } = await params
    let p
    try { p = await adminGetProduct(id) } catch (e) { if (e instanceof AppError) notFound(); throw e }
    const [cats, brands] = await Promise.all([adminListCategories(), adminListBrands()])
    const fin = has(user, 'finance.view')
    if (!fin) p.variants = p.variants.map(({ costKobo, ...v }) => (void costKobo, v))
    return (<div><PageHeader back={{ href: '/admin/products', label: 'Products' }} title={p.name}
        actions={<>{p.status === 'PUBLISHED' && <Link href={`/p/${p.slug}`} target="_blank" className={btn.ghost}>View on store</Link>}{has(user, 'inventory.receive') && <Link href={`/admin/inventory?q=${encodeURIComponent(p.variants[0]?.sku || '')}`} className={btn.ghost}>Manage stock</Link>}</>} />
        <ProductForm product={JSON.parse(JSON.stringify(p))} categories={cats} brands={brands} showCost={fin} readOnly={!has(user, 'products.update')} canArchive={has(user, 'products.delete')} /></div>)
}
