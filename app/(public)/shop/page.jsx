import { Suspense } from 'react'
import Listing, { hasFilters } from '@/components/Listing'
import Breadcrumbs from '@/components/Breadcrumbs'
import ListingSkeleton from '@/components/ListingSkeleton'

export async function generateMetadata({ searchParams }) {
    const sp = await searchParams
    return {
        title: sp.q ? `Search results for “${String(sp.q).slice(0, 60)}”` : 'Shop Phones, Gadgets & Accessories',
        description: 'Browse original smartphones, earbuds, smart watches, chargers and accessories with nationwide delivery in Nigeria.',
        alternates: { canonical: '/shop' },
        // Filtered/sorted/search URLs are not indexed to avoid thin duplicate pages.
        robots: hasFilters(sp) || sp.page ? { index: false, follow: true } : undefined,
    }
}

export default async function Shop({ searchParams }) {
    const sp = await searchParams
    return (
        <Suspense key={JSON.stringify(sp)} fallback={<ListingSkeleton />}>
            <Listing basePath="/shop" searchParams={sp} heading={sp.q ? 'Search results' : 'All Products'}
                breadcrumbs={<Breadcrumbs items={[{ name: 'Home', href: '/' }, { name: 'Shop', href: '/shop' }]} />} />
        </Suspense>
    )
}
