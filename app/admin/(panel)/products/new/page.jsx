import { PageHeader } from '@/components/admin/ui'
import ProductForm from '@/components/admin/ProductForm'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { adminListCategories, adminListBrands } from '@/lib/server/services/catalog'
export const metadata = { title: 'Add product' }
export default async function NewProduct() {
    const user = await requireStaffPage('products.create')
    const [cats, brands] = await Promise.all([adminListCategories(), adminListBrands()])
    return (<div><PageHeader back={{ href: '/admin/products', label: 'Products' }} title="Add product" subtitle="After saving, add opening stock (and IMEIs for phones) from Inventory." />
        <ProductForm categories={cats} brands={brands} showCost={has(user, 'finance.view')} canArchive={has(user, 'products.delete')} /></div>)
}
