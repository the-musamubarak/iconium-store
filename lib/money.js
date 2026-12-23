// Shared (client + server) money helpers. All amounts are integer kobo.
const fmt = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0, maximumFractionDigits: 0 })
const fmt2 = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Format kobo as Naira, e.g. 426000 -> "₦4,260". Rounded to whole naira unless { decimals: true }. */
export function naira(kobo, { decimals = false } = {}) {
    const v = Number(kobo || 0) / 100
    return (decimals ? fmt2 : fmt).format(v)
}
/** Convert a Naira amount (number or string) to integer kobo. */
export function toKobo(nairaValue) {
    const n = typeof nairaValue === 'string' ? Number(nairaValue.replace(/[₦,\s]/g, '')) : Number(nairaValue)
    if (!Number.isFinite(n)) return NaN
    return Math.round(n * 100)
}
export const toNaira = (kobo) => Number(kobo || 0) / 100
/** Whole-number discount percentage, or null */
export function discountPercent(priceKobo, compareAtKobo) {
    if (!compareAtKobo || compareAtKobo <= priceKobo) return null
    return Math.round(((compareAtKobo - priceKobo) / compareAtKobo) * 100)
}
