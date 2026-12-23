import { notFound } from 'next/navigation'
import Breadcrumbs from '@/components/Breadcrumbs'
import JsonLd from '@/components/JsonLd'
import ProductView from '@/components/ProductView'
import ProductGrid from '@/components/ProductGrid'
import Title from '@/components/Title'
import { getProductBySlug, listProducts } from '@/lib/server/services/catalog'
import { getPublicZones } from '@/lib/server/services/admin'
import { getStoreSettings } from '@/lib/server/settings'
import { absUrl } from '@/lib/site'
import { naira } from '@/lib/money'

export const revalidate = 120

export async function generateMetadata({ params }) {
    const { slug } = await params
    const p = await getProductBySlug(slug)
    if (!p) return { title: 'Product not found', robots: { index: false } }
    const min = Math.min(...p.variants.map((v) => v.priceKobo))
    const desc = p.seoDescription || `${p.name} — ${p.shortDescription || ''} Buy at ${naira(min)} from ICONIUM with ${p.warrantyMonths ? p.warrantyMonths + '-month warranty' : 'warranty'} and nationwide delivery in Nigeria.`.replace(/\s+/g, ' ').slice(0, 165)
    const img = p.images[0]?.url
    return {
        title: p.seoTitle || `${p.name} Price in Nigeria`, description: desc, alternates: { canonical: `/p/${p.slug}` },
        openGraph: { title: p.seoTitle || p.name, description: desc, url: `/p/${p.slug}`, type: 'website', images: img ? [{ url: absUrl(img), alt: p.name }] : undefined },
    }
}

export default async function ProductPage({ params }) {
    const { slug } = await params
    const p = await getProductBySlug(slug)
    if (!p) notFound()
    const [zones, settings, related] = await Promise.all([getPublicZones(), getStoreSettings(), listProducts({ category: p.category?.slug, perPage: 4, excludeId: p.id, inStock: true })])
    const prices = p.variants.map((v) => v.priceKobo / 100)
    const anyStock = p.variants.some((v) => v.available > 0)
    const ld = {
        '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: (p.shortDescription || p.description || '').slice(0, 500),
        image: p.images.map((i) => absUrl(i.url)), sku: p.variants[0]?.sku, brand: p.brand ? { '@type': 'Brand', name: p.brand.name } : undefined,
        category: p.category?.name, url: absUrl(`/p/${p.slug}`),
        offers: p.variants.length > 1
            ? { '@type': 'AggregateOffer', priceCurrency: 'NGN', lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: p.variants.length, availability: anyStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' }
            : { '@type': 'Offer', priceCurrency: 'NGN', price: prices[0], availability: anyStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: absUrl(`/p/${p.slug}`), itemCondition: /used/i.test(p.variants[0]?.attributes?.condition || '') ? 'https://schema.org/UsedCondition' : 'https://schema.org/NewCondition', seller: { '@type': 'Organization', name: settings.storeName } },
        // Only real, approved reviews produce rating markup.
        ...(p.rating.count > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating.avg, reviewCount: p.rating.count } } : {}),
    }
    return (
        <div className="mx-6">
            <div className="max-w-7xl mx-auto">
                <JsonLd data={ld} />
                <Breadcrumbs items={[{ name: 'Home', href: '/' }, ...(p.category ? [{ name: p.category.name, href: `/c/${p.category.slug}` }] : []), { name: p.name, href: `/p/${p.slug}` }]} />
                <ProductView product={p} zones={zones} settings={{ whatsappNumber: settings.whatsappNumber, pickupEnabled: settings.pickupEnabled, nationwideDeliveryText: settings.nationwideDeliveryText }} />
                {related.items.length > 0 && (
                    <section className="my-20">
                        <Title title="You may also like" href={p.category ? `/c/${p.category.slug}` : '/shop'} description={p.category ? `More from ${p.category.name}` : ''} />
                        <div className="mt-8"><ProductGrid products={related.items} /></div>
                    </section>
                )}
            </div>
        </div>
    )
}
