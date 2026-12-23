import { PageHeader, Table, Td, Badge } from '@/components/admin/ui'
import { FormModalButton } from '@/components/admin/client'
import { requireStaffPage } from '@/lib/server/admin-page'
import { adminListCategories, adminListBrands } from '@/lib/server/services/catalog'

export const metadata = { title: 'Categories & brands' }

export default async function CatalogPage() {
    await requireStaffPage('catalog.manage')
    const [cats, brands] = await Promise.all([adminListCategories(), adminListBrands()])
    const catFields = [
        { name: 'name', label: 'Name', required: true }, { name: 'slug', label: 'URL slug', help: 'Leave empty to generate' },
        { name: 'parentId', label: 'Parent category', type: 'select', options: cats.map((c) => ({ value: c.id, label: c.name })) },
        { name: 'sortOrder', label: 'Sort order', type: 'number', default: 0 },
        { name: 'seoTitle', label: 'SEO title (e.g. "Smartphones in Nigeria")', col: 2 }, { name: 'seoDescription', label: 'SEO description', type: 'textarea', rows: 2 },
        { name: 'description', label: 'Intro text shown on the category page', type: 'textarea' }, { name: 'isActive', label: 'Active (visible on store)', type: 'checkbox', default: true },
    ]
    const brandFields = [{ name: 'name', label: 'Name', required: true }, { name: 'slug', label: 'URL slug' }, { name: 'description', label: 'Description (shown on brand page)', type: 'textarea' }, { name: 'isActive', label: 'Active', type: 'checkbox', default: true }]
    return (
        <div className="space-y-8">
            <PageHeader title="Categories & brands" subtitle="Each active category and brand gets its own indexable SEO page." />
            <section>
                <div className="flex items-center justify-between mb-3"><h2 className="font-medium">Categories</h2><FormModalButton label="+ Category" title="New category" fields={catFields} path="admin/categories" wide /></div>
                <Table head={['Name', 'Page', 'Products', 'Status', '']}>
                    {cats.map((c) => (
                        <tr key={c.id}><Td className="font-medium">{c.parent_id && <span className="text-slate-400">↳ </span>}{c.name}</Td><Td className="text-xs text-slate-500">/c/{c.slug}</Td><Td>{c.product_count}</Td><Td><Badge value={c.is_active ? 'ACTIVE' : 'DEACTIVATED'}>{c.is_active ? 'Active' : 'Hidden'}</Badge></Td>
                            <Td className="text-right"><FormModalButton label="Edit" title={`Edit ${c.name}`} buttonClass="text-sm text-blue-700" fields={catFields.map((f) => (f.name === 'parentId' ? { ...f, options: f.options.filter((o) => o.value !== c.id) } : f))} path={`admin/categories/${c.id}`} method="PUT" wide
                                initial={{ name: c.name, slug: c.slug, parentId: c.parent_id, sortOrder: c.sort_order, seoTitle: c.seo_title, seoDescription: c.seo_description, description: c.description, isActive: c.is_active }} /></Td></tr>
                    ))}
                </Table>
            </section>
            <section>
                <div className="flex items-center justify-between mb-3"><h2 className="font-medium">Brands</h2><FormModalButton label="+ Brand" title="New brand" fields={brandFields} path="admin/brands" /></div>
                <Table head={['Name', 'Page', 'Products', 'Status', '']}>
                    {brands.map((b) => (
                        <tr key={b.id}><Td className="font-medium">{b.name}</Td><Td className="text-xs text-slate-500">/b/{b.slug}</Td><Td>{b.product_count}</Td><Td><Badge value={b.is_active ? 'ACTIVE' : 'DEACTIVATED'}>{b.is_active ? 'Active' : 'Hidden'}</Badge></Td>
                            <Td className="text-right"><FormModalButton label="Edit" title={`Edit ${b.name}`} buttonClass="text-sm text-blue-700" fields={brandFields} path={`admin/brands/${b.id}`} method="PUT" initial={{ name: b.name, slug: b.slug, description: b.description, isActive: b.is_active }} /></Td></tr>
                    ))}
                </Table>
            </section>
        </div>
    )
}
