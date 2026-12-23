export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')
export const absUrl = (p = '/') => (p.startsWith('http') ? p : SITE_URL + (p.startsWith('/') ? p : '/' + p))
export function waLink(number, text) {
    let d = String(number || '').replace(/\D/g, '')
    if (d.startsWith('0')) d = '234' + d.slice(1)
    return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}
