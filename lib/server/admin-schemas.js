import 'server-only'
import { z, reqStr, optStr, optEmail, uuid, kobo, posKobo, dateStr, stateCode } from './validation'
import { STATE_CODES } from '@/lib/ng'

export const categorySchema = z.object({ name: reqStr(80, 'Name'), slug: optStr(120), parentId: uuid.optional().nullable(), description: optStr(2000), imageUrl: optStr(1000),
    seoTitle: optStr(70), seoDescription: optStr(170), sortOrder: z.coerce.number().int().default(0), isActive: z.boolean().default(true) })
export const brandSchema = z.object({ name: reqStr(80, 'Name'), slug: optStr(120), logoUrl: optStr(1000), description: optStr(2000), isActive: z.boolean().default(true) })
export const supplierSchema = z.object({ name: reqStr(120, 'Name'), contactName: optStr(120), phone: optStr(20), email: optEmail, address: optStr(400),
    bankName: optStr(80), accountName: optStr(120), accountNumber: optStr(20), notes: optStr(2000), isActive: z.boolean().default(true) })
export const poSchema = z.object({
    supplierId: uuid, expectedAt: z.union([dateStr, z.literal('')]).optional().nullable().transform((v) => v || null), shippingKobo: kobo.default(0), otherCostsKobo: kobo.default(0), notes: optStr(2000),
    items: z.array(z.object({ variantId: uuid, quantity: z.coerce.number().int().min(1).max(10000), unitCostKobo: posKobo })).min(1, 'Add at least one item').max(200),
})
export const expenseSchema = z.object({ categoryId: uuid, amountKobo: posKobo, description: reqStr(300, 'Description'), paidAt: dateStr, method: optStr(60), reference: optStr(120), receiptUrl: optStr(1000) })
const optDate = z.union([z.string().datetime({ offset: true }), z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/), z.literal('')]).optional().nullable().transform((v) => (v ? new Date(v) : null))
export const couponSchema = z.object({
    code: reqStr(40, 'Code').regex(/^[A-Za-z0-9_-]+$/, 'Code may contain letters, numbers, dash and underscore'), description: optStr(200),
    type: z.enum(['PERCENT', 'FIXED']), value: z.coerce.number().int().positive('Value must be greater than zero'), minOrderKobo: kobo.default(0), maxDiscountKobo: kobo.optional().nullable(),
    startsAt: optDate, expiresAt: optDate, usageLimit: z.coerce.number().int().positive().optional().nullable(), isPublic: z.boolean().default(false), isActive: z.boolean().default(true),
})
export const zoneSchema = z.object({
    name: reqStr(80, 'Name'), states: z.array(z.string().refine((s) => STATE_CODES.includes(s), 'Invalid state')).max(37).default([]),
    feeKobo: kobo, freeThresholdKobo: kobo.optional().nullable(), etaMinDays: z.coerce.number().int().min(0).max(60), etaMaxDays: z.coerce.number().int().min(0).max(60),
    isActive: z.boolean().default(true), sortOrder: z.coerce.number().int().default(0),
})
export const settingsSchema = z.object({
    storeName: reqStr(60, 'Store name'), tagline: optStr(120), legalName: optStr(120), email: optEmail, phone: optStr(30),
    whatsappNumber: reqStr(20, 'WhatsApp number'), address: optStr(300), openingHours: optStr(120),
    bankName: reqStr(80, 'Bank name'), accountName: reqStr(120, 'Account name'), accountNumber: reqStr(10, 'Account number').regex(/^\d{10}$/, 'NUBAN account number must be 10 digits'),
    reservationHours: z.coerce.number().int().min(1).max(168), receiptExtensionHours: z.coerce.number().int().min(0).max(168),
    pickupEnabled: z.boolean(), pickupAddress: optStr(300), nationwideDeliveryText: optStr(120), announcement: optStr(160),
    heroStartingPriceKobo: kobo, lowStockDefault: z.coerce.number().int().min(0).max(1000),
    socials: z.object({ instagram: optStr(200), facebook: optStr(200), x: optStr(200), tiktok: optStr(200) }).partial().default({}),
})
export function stripFinance(d) {
    for (const k of ['current', 'previous']) for (const f of ['cogsKobo', 'grossProfitKobo', 'grossMargin', 'expensesKobo', 'netProfitKobo']) d[k][f] = null
    d.series = d.series.map((p) => ({ ...p, profit: null, expenses: null }))
    d.inventory.cost_value = null
    return d
}
export { stateCode, posKobo }
