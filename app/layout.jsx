import '@fontsource/outfit/400.css'
import '@fontsource/outfit/500.css'
import '@fontsource/outfit/600.css'
import { Toaster } from 'react-hot-toast'
import StoreProvider from '@/app/StoreProvider'
import Analytics from '@/components/Analytics'
import './globals.css'

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')

export const metadata = {
    metadataBase: new URL(SITE),
    title: { default: 'ICONIUM — Smartphones, Gadgets & Accessories in Nigeria', template: '%s | ICONIUM' },
    description: 'Shop original smartphones, earbuds, smart watches, chargers and accessories at trusted prices. Nationwide delivery across Nigeria from ICONIUM, a DeGreat Communication company.',
    applicationName: 'ICONIUM',
    openGraph: { type: 'website', siteName: 'ICONIUM', locale: 'en_NG' },
    twitter: { card: 'summary_large_image' },
    verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
    formatDetection: { telephone: false },
}
export const viewport = { themeColor: '#16a34a', width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }) {
    return (
        <html lang="en-NG">
            <body suppressHydrationWarning className="antialiased text-slate-800" style={{ fontFamily: 'Outfit, ui-sans-serif, system-ui, sans-serif' }}>
                <StoreProvider>
                    <Toaster position="top-center" />
                    {children}
                </StoreProvider>
                <Analytics />
            </body>
        </html>
    )
}
