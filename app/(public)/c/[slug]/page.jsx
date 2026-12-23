import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import Listing, { hasFilters } from '@/components/Listing'
import Breadcrumbs from '@/components/Breadcrumbs'
import ListingSkeleton from '@/components/ListingSkeleton'
import { getCategoryBySlug } from '@/lib/server/services/catalog'

export async function generateMetadata({ params, searchParams }) {
    const [{ slug }, sp] = await Promise.all([params, searchParams])
    const c = await getCategoryBySlug(slug)
    if (!c) return { title: 'Category not found' }
    return {
        title: c.seoTitle || `${c.name} in Nigeria`, description: c.seoDescription || c.description || `Shop ${c.name} at ICONIUM with nationwide delivery.`,
        alternates: { canonical: `/c/${c.slug}` }, robots: hasFilters(sp) || sp.page ? { index: false, follow: true } : undefined,
        openGraph: { title: c.seoTitle || c.name, url: `/c/${c.slug}` },
    }
}

export default async function CategoryPage({ params, searchParams }) {
    const [{ slug }, sp] = await Promise.all([params, searchParams])
    const c = await getCategoryBySlug(slug)
    if (!c) notFound()
    return (
        <Suspense key={JSON.stringify(sp)} fallback={<ListingSkeleton />}>
            <Listing basePath={`/c/${c.slug}`} searchParams={sp} fixed={{ category: c.slug }} heading={c.seoTitle || c.name} intro={c.description}
                breadcrumbs={<Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Shop', href: '/shop' }, { name: c.name, href: `/c/${c.slug}` }]} />} />
        </Suspense>
    )
}
