// Nigeria-specific helpers shared by client and server.
export const NG_STATES = [
    ['AB', 'Abia'], ['AD', 'Adamawa'], ['AK', 'Akwa Ibom'], ['AN', 'Anambra'], ['BA', 'Bauchi'], ['BY', 'Bayelsa'],
    ['BE', 'Benue'], ['BO', 'Borno'], ['CR', 'Cross River'], ['DE', 'Delta'], ['EB', 'Ebonyi'], ['ED', 'Edo'],
    ['EK', 'Ekiti'], ['EN', 'Enugu'], ['FC', 'FCT - Abuja'], ['GO', 'Gombe'], ['IM', 'Imo'], ['JI', 'Jigawa'],
    ['KD', 'Kaduna'], ['KN', 'Kano'], ['KT', 'Katsina'], ['KE', 'Kebbi'], ['KO', 'Kogi'], ['KW', 'Kwara'],
    ['LA', 'Lagos'], ['NA', 'Nasarawa'], ['NI', 'Niger'], ['OG', 'Ogun'], ['ON', 'Ondo'], ['OS', 'Osun'],
    ['OY', 'Oyo'], ['PL', 'Plateau'], ['RI', 'Rivers'], ['SO', 'Sokoto'], ['TA', 'Taraba'], ['YO', 'Yobe'], ['ZA', 'Zamfara'],
].map(([code, name]) => ({ code, name }))
export const STATE_CODES = NG_STATES.map((s) => s.code)
export const stateName = (code) => NG_STATES.find((s) => s.code === code)?.name || code || ''

/** Normalise Nigerian phone numbers to 0XXXXXXXXXX (11 digits). Returns null if invalid. */
export function normalizePhone(input) {
    if (!input) return null
    let d = String(input).replace(/[^\d+]/g, '')
    if (d.startsWith('+234')) d = '0' + d.slice(4)
    else if (d.startsWith('234') && d.length === 13) d = '0' + d.slice(3)
    else if (d.length === 10 && /^[789]/.test(d)) d = '0' + d
    return /^0[789][01]\d{8}$/.test(d) ? d : null
}
/** wa.me format: 234XXXXXXXXXX */
export function phoneToWa(phone) {
    const n = normalizePhone(phone)
    return n ? '234' + n.slice(1) : String(phone || '').replace(/\D/g, '')
}
/** IMEI validity: 15 digits + Luhn checksum */
export function isValidImei(imei) {
    const s = String(imei || '').trim()
    if (!/^\d{15}$/.test(s)) return false
    let sum = 0
    for (let i = 0; i < 15; i++) {
        let n = Number(s[14 - i])
        if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9 }
        sum += n
    }
    return sum % 10 === 0
}
export function slugify(str) {
    return String(str || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 140)
}
