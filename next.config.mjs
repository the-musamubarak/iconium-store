/** @type {import('next').NextConfig} */
const securityHeaders = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
    {
        key: 'Content-Security-Policy',
        value: [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://connect.facebook.net",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob: https://*.public.blob.vercel-storage.com https://www.google-analytics.com https://www.facebook.com",
            "font-src 'self' data:",
            "connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://connect.facebook.net",
            "frame-ancestors 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "object-src 'none'",
        ].join('; '),
    },
]

const nextConfig = {
    poweredByHeader: false,
    turbopack: { root: process.cwd() },
    // NEXT_OUTPUT=standalone produces a self-contained server for cPanel/VPS hosting (e.g. NairaHost). Vercel ignores it.
    output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
    images: {
        formats: ['image/avif', 'image/webp'],
        remotePatterns: [{ protocol: 'https', hostname: '*.public.blob.vercel-storage.com' }],
    },
    async headers() {
        return [
            { source: '/:path*', headers: securityHeaders },
            { source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }, { key: 'Cache-Control', value: 'no-store' }] },
            { source: '/seed/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
        ]
    },
    async redirects() {
        return [
            { source: '/orders', destination: '/track', permanent: true },
            { source: '/product/:id', destination: '/shop', permanent: true },
        ]
    },
}

export default nextConfig
