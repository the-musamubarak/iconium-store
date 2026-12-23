import { NextResponse } from 'next/server'

// Fast redirect for signed-out visitors. Real authorisation happens on the server for every admin page and API call.
export function middleware(req) {
    const { pathname, search } = req.nextUrl
    if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
        const has = req.cookies.get('__Host-icn_session') || req.cookies.get('icn_session')
        if (!has) {
            const url = req.nextUrl.clone()
            url.pathname = '/admin/login'
            url.search = `?next=${encodeURIComponent(pathname + search)}`
            return NextResponse.redirect(url)
        }
    }
    const res = NextResponse.next({ request: { headers: new Headers({ ...Object.fromEntries(req.headers), 'x-pathname': pathname }) } })
    return res
}
export const config = { matcher: ['/admin/:path*'] }
