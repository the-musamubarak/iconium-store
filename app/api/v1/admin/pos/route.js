import { route } from '@/lib/server/route'
import { z, uuid, optStr, kobo, optEmail } from '@/lib/server/validation'
import { createInStoreSale } from '@/lib/server/services/orders'
import { forbidden } from '@/lib/server/errors'

const schema = z.object({
    items: z.array(z.object({ variantId: uuid, quantity: z.coerce.number().int().min(1).max(100), unitPriceKobo: kobo.optional().nullable(), serials: z.array(z.string().max(64)).max(100).default([]) })).min(1).max(50),
    customerName: optStr(120), customerPhone: optStr(20), customerEmail: optEmail,
    paymentMethod: z.enum(['CASH', 'POS', 'BANK_TRANSFER', 'OTHER']), reference: optStr(120),
    discountKobo: kobo.default(0), amountPaidKobo: kobo.optional(), note: optStr(500), channel: z.enum(['IN_STORE', 'PHONE', 'WHATSAPP']).default('IN_STORE'),
})
export const POST = route({ permission: 'pos.sell', body: schema }, async ({ body, user }) => {
    const overrides = body.items.some((i) => i.unitPriceKobo != null) || body.discountKobo > 0
    if (overrides && !user.permissions.includes('products.update')) throw forbidden('Only managers can change prices or give discounts')
    return createInStoreSale(body, user)
})
