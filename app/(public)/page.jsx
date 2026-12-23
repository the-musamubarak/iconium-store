import Hero from '@/components/Hero'
import Newsletter from '@/components/Newsletter'
import OurSpecs from '@/components/OurSpec'
import Title from '@/components/Title'
import ProductGrid from '@/components/ProductGrid'
import JsonLd from '@/components/JsonLd'
import { listProducts, getNavCategories } from '@/lib/server/services/catalog'
import { getStoreSettings } from '@/lib/server/settings'
import { SITE_URL } from '@/lib/site'

export const revalidate = 300

export default async function Home() {
    const [settings, categories, latest, best, deals] = await Promise.all([
        getStoreSettings(), getNavCategories(),
        listProducts({ sort: 'newest', perPage: 8 }),
        listProducts({ sort: 'popular', perPage: 8 }),
        listProducts({ sort: 'discount', perPage: 4, inStock: true }),
    ])
    return (
        <div>
            <JsonLd data={[
                { '@context': 'https://schema.org', '@type': 'Organization', name: settings.storeName, legalName: settings.legalName, url: SITE_URL, logo: `${SITE_URL}/icon.png`, email: settings.email, telephone: settings.phone,
                    sameAs: Object.values(settings.socials || {}).filter(Boolean) },
                { '@context': 'https://schema.org', '@type': 'WebSite', name: settings.storeName, url: SITE_URL,
                    potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/shop?q={search_term_string}` }, 'query-input': 'required name=search_term_string' } },
            ]} />
            <Hero startingPriceKobo={settings.heroStartingPriceKobo} announcement={settings.announcement} categories={categories.filter((c) => !c.parentId)} />
            <section className="px-6 my-20 max-w-7xl mx-auto">
                <Title title="New Arrivals" description="The latest phones and gadgets just landed at ICONIUM." href="/shop?sort=newest" />
                <div className="mt-10"><ProductGrid products={latest.items} priorityCount={4} /></div>
            </section>
            {deals.items.some((p) => p.discount) && (
                <section className="px-6 my-20 max-w-7xl mx-auto">
                    <Title title="Top Deals" description="Biggest savings right now — while stock lasts." href="/shop?sort=discount" />
                    <div className="mt-10"><ProductGrid products={deals.items.filter((p) => p.discount)} /></div>
                </section>
            )}
            <section className="px-6 my-20 max-w-7xl mx-auto">
                <Title title="Best Sellers" description="What Nigerians are buying most from us." href="/shop?sort=popular" />
                <div className="mt-10"><ProductGrid products={best.items} /></div>
            </section>
            <OurSpecs />
            <Newsletter />
        </div>
    )
}
