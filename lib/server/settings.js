import 'server-only'
import { eq } from 'drizzle-orm'
import { db, schema } from './db'

export const DEFAULT_STORE_SETTINGS = {
    storeName: 'ICONIUM',
    tagline: 'DeGreat Communication Company',
    legalName: 'DeGreat Communication',
    email: 'hello@iconium.ng',
    phone: '0800 000 0000',
    whatsappNumber: '08000000000', // PLACEHOLDER — replace in Admin → Settings
    address: 'Shop address, City, State, Nigeria',
    openingHours: 'Mon–Sat, 9:00am – 7:00pm',
    bankName: 'Demo Bank Plc', // PLACEHOLDER
    accountName: 'DeGreat Communication', // PLACEHOLDER
    accountNumber: '0123456789', // PLACEHOLDER
    reservationHours: 24,
    receiptExtensionHours: 24,
    pickupEnabled: true,
    pickupAddress: 'Pick up at our shop (address above)',
    nationwideDeliveryText: 'Nationwide delivery to all 36 states + FCT',
    announcement: 'Welcome to ICONIUM — discover your next favourite gadget.',
    heroStartingPriceKobo: 500000,
    lowStockDefault: 3,
    socials: { instagram: '', facebook: '', x: '', tiktok: '' },
}

export async function getStoreSettings(tx = db) {
    const row = await tx.select().from(schema.settings).where(eq(schema.settings.key, 'store')).limit(1)
    return { ...DEFAULT_STORE_SETTINGS, ...(row[0]?.value || {}) }
}
export async function saveStoreSettings(value, tx = db) {
    const merged = { ...(await getStoreSettings(tx)), ...value }
    await tx.insert(schema.settings).values({ key: 'store', value: merged })
        .onConflictDoUpdate({ target: schema.settings.key, set: { value: merged, updatedAt: new Date() } })
    return merged
}
