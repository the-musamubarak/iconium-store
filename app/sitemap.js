import { sitemapEntries } from '@/lib/server/services/catalog'
import { SITE_URL } from '@/lib/site'

export const revalidate = 3600

export default async function sitemap() {
    const { products, categories, brands } = await sitemapEntries()
    const now = new Date()
    return [
        { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
        { url: `${SITE_URL}/shop`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
        ...categories.map((c) => ({ url: `${SITE_URL}/c/${c.slug}`, lastModified: now, changeFrequency: 'daily', priority: 0.8 })),
        ...brands.map((b) => ({ url: `${SITE_URL}/b/${b.slug}`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 })),
        ...products.map((p) => ({ url: `${SITE_URL}/p/${p.slug}`, lastModified: p.updatedAt, changeFrequency: 'weekly', priority: 0.8 })),
        ...['about', 'contact', 'how-to-pay', 'delivery-returns', 'privacy', 'terms', 'track'].map((p) => ({ url: `${SITE_URL}/${p}`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 })),
    ]
}
