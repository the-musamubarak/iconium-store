import Banner from '@/components/Banner'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import WhatsAppButton from '@/components/WhatsAppButton'
import NavProgress from '@/components/NavProgress'
import { Suspense } from 'react'
import { getStoreSettings } from '@/lib/server/settings'
import { getNavCategories } from '@/lib/server/services/catalog'
import { getPublicCoupon } from '@/lib/server/services/admin'

export const revalidate = 300

export default async function PublicLayout({ children }) {
    const [settings, categories, coupon] = await Promise.all([getStoreSettings(), getNavCategories(), getPublicCoupon()])
    return (
        <>
            <Suspense><NavProgress /></Suspense>
            <Banner coupon={coupon} />
            <Navbar categories={categories.filter((c) => !c.parentId)} />
            <main className="min-h-[60vh]">{children}</main>
            <Footer settings={settings} categories={categories.filter((c) => !c.parentId).slice(0, 6)} />
            <WhatsAppButton number={settings.whatsappNumber} />
        </>
    )
}
