import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import Listing, { hasFilters } from '@/components/Listing'
import Breadcrumbs from '@/components/Breadcrumbs'
import ListingSkeleton from '@/components/ListingSkeleton'
import { getBrandBySlug } from '@/lib/server/services/catalog'

const title = (b) => (b.name === 'Apple' ? 'Apple iPhones & Accessories in Nigeria' : `${b.name} Phones & Accessories in Nigeria`)

export async function generateMetadata({ params, searchParams }) {
    const [{ slug }, sp] = await Promise.all([params, searchParams])
    const b = await getBrandBySlug(slug)
    if (!b) return { title: 'Brand not found' }
    return {
        title: title(b), description: b.description || `Shop original ${b.name} products at ICONIUM with warranty and nationwide delivery.`,
        alternates: { canonical: `/b/${b.slug}` }, robots: hasFilters(sp) || sp.page ? { index: false, follow: true } : undefined,
    }
}

export default async function BrandPage({ params, searchParams }) {
    const [{ slug }, sp] = await Promise.all([params, searchParams])
    const b = await getBrandBySlug(slug)
    if (!b) notFound()
    return (
        <Suspense key={JSON.stringify(sp)} fallback={<ListingSkeleton />}>
            <Listing basePath={`/b/${b.slug}`} searchParams={sp} fixed={{ brand: b.slug }} heading={title(b)} intro={b.description}
                breadcrumbs={<Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Brands', href: '/shop' }, { name: b.name, href: `/b/${b.slug}` }]} />} />
        </Suspense>
    )
}
