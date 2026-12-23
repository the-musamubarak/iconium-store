// Shared (client + server) SKU suggestion. Format: BRAND-MODEL-OPTIONS, e.g. "INF-HOT40I-4-128-BLU".
// The server makes the final SKU unique (adds -2, -3 … if needed); the form shows the same suggestion as a preview.

const clean = (s) => String(s || '').toUpperCase().replace(/\+/g, 'PLUS').replace(/[^A-Z0-9]/g, '')

function brandCode(brandName) {
    const b = clean(brandName)
    return b ? b.slice(0, 3) : 'GEN'
}

function modelCode(productName, brandName) {
    let name = String(productName || '')
    if (brandName) name = name.replace(new RegExp(`^\\s*${brandName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*`, 'i'), '')
    return clean(name).slice(0, 14) || 'ITEM'
}

// "4GB" -> "4", "1TB" -> "1TB"; colours use the first 3 letters of the last word ("Palm Blue" -> "BLU").
function optionCode(key, value) {
    const v = String(value || '').trim()
    if (!v) return ''
    if (key === 'ram' || key === 'storage') {
        const m = v.toUpperCase().match(/(\d+(?:\.\d+)?)\s*(TB|GB|MB)?/)
        if (!m) return clean(v).slice(0, 6)
        return m[2] === 'TB' ? `${m[1]}TB` : m[1]
    }
    if (key === 'colour') return clean(v.split(/\s+/).pop()).slice(0, 3)
    if (key === 'condition') return /new/i.test(v) ? '' : clean(v).slice(0, 3) // brand new is the default; mark UK-used etc.
    if (key === 'network') return ''
    return clean(v).slice(0, 6)
}

const ORDER = ['ram', 'storage', 'size', 'type', 'compatibility', 'colour', 'condition']

/** Suggest a SKU from the product name, brand and variant options. */
export function suggestSku({ productName, brandName, attributes = {} }) {
    const opts = ORDER.map((k) => optionCode(k, attributes[k])).filter(Boolean)
    return [brandCode(brandName), modelCode(productName, brandName), ...opts].join('-').slice(0, 60)
}
