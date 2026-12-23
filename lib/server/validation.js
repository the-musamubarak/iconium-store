import 'server-only'
import { z } from 'zod'
import { STATE_CODES, normalizePhone, isValidImei } from '@/lib/ng'

export const str = (max = 500) => z.string().trim().max(max)
export const reqStr = (max = 500, label = 'This field') => z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max)
export const optStr = (max = 500) => z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null))
export const kobo = z.coerce.number().int('Amount must be whole kobo').min(0).max(100_000_000_000)
export const posKobo = z.coerce.number().int().positive('Amount must be greater than zero').max(100_000_000_000)
export const uuid = z.string().uuid()
export const phone = z.string().trim().transform((v, ctx) => {
    const n = normalizePhone(v)
    if (!n) { ctx.addIssue({ code: 'custom', message: 'Enter a valid Nigerian phone number, e.g. 08012345678' }); return z.NEVER }
    return n
})
export const stateCode = z.string().refine((v) => STATE_CODES.includes(v), 'Select a valid state')
export const imei = z.string().trim().refine(isValidImei, 'Invalid IMEI (must be 15 digits with a valid check digit)')
export const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(255)
export const optEmail = z.union([email, z.literal('')]).optional().nullable().transform((v) => v || null)
export const page = z.coerce.number().int().min(1).max(10_000).default(1)
export const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')

export const specSchema = z.array(z.object({ label: reqStr(80, 'Spec label'), value: reqStr(300, 'Spec value') })).max(60)

export const variantInput = z.object({
    id: uuid.optional(),
    // Optional: left blank, the server generates one (see lib/sku.js).
    sku: z.string().trim().max(64).regex(/^[A-Za-z0-9._-]*$/, 'SKU may contain letters, numbers, dot, dash and underscore only').optional().nullable().transform((v) => v || ''),
    name: reqStr(120, 'Variant name'),
    attributes: z.record(z.string(), z.string().max(120)).default({}),
    priceKobo: posKobo,
    compareAtKobo: kobo.optional().nullable(),
    costKobo: kobo.optional().nullable(),
    tracking: z.enum(['QUANTITY', 'SERIALIZED']),
    lowStockThreshold: z.coerce.number().int().min(0).max(10_000).default(3),
    isActive: z.boolean().default(true),
})

export const productInput = z.object({
    name: reqStr(200, 'Product name'),
    slug: str(160).optional(),
    type: z.enum(['PHONE', 'ACCESSORY', 'OTHER']),
    brandId: uuid.optional().nullable(),
    categoryId: uuid.optional().nullable(),
    shortDescription: optStr(300),
    description: optStr(20_000),
    specs: specSchema.default([]),
    warrantyMonths: z.coerce.number().int().min(0).max(120).default(0),
    warrantyText: optStr(300),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
    isFeatured: z.boolean().default(false),
    isNewArrival: z.boolean().default(false),
    isOfficialStore: z.boolean().default(true),
    seoTitle: optStr(70),
    seoDescription: optStr(170),
    images: z.array(z.object({ url: reqStr(1000, 'Image URL'), alt: optStr(200) })).max(12).default([]),
    variants: z.array(variantInput).min(1, 'Add at least one variant').max(50),
})

export const checkoutInput = z.object({
    items: z.array(z.object({ variantId: uuid, quantity: z.coerce.number().int().min(1).max(20) })).min(1, 'Your cart is empty').max(30),
    customerName: reqStr(120, 'Full name'),
    customerPhone: phone,
    customerEmail: optEmail,
    deliveryMethod: z.enum(['DELIVERY', 'PICKUP']).default('DELIVERY'),
    shipState: stateCode.optional().nullable(),
    shipCity: optStr(120),
    shipAddress: optStr(400),
    shipLandmark: optStr(200),
    couponCode: optStr(40),
    customerNote: optStr(1000),
    paymentMethod: z.enum(['BANK_TRANSFER', 'PAYSTACK']).default('BANK_TRANSFER'),
    website: z.string().max(0).optional(), // honeypot: bots fill this
}).superRefine((v, ctx) => {
    if (v.paymentMethod === 'PAYSTACK' && !v.customerEmail) ctx.addIssue({ code: 'custom', path: ['customerEmail'], message: 'Enter your email — Paystack sends your payment receipt there' })
    if (v.deliveryMethod === 'DELIVERY') {
        if (!v.shipState) ctx.addIssue({ code: 'custom', path: ['shipState'], message: 'Select your state' })
        if (!v.shipCity) ctx.addIssue({ code: 'custom', path: ['shipCity'], message: 'Enter your city/town' })
        if (!v.shipAddress) ctx.addIssue({ code: 'custom', path: ['shipAddress'], message: 'Enter your delivery address' })
    }
})

export { z }
