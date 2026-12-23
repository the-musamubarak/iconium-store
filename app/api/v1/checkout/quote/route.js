import { route } from '@/lib/server/route'
import { z, uuid, optStr } from '@/lib/server/validation'
import { quote } from '@/lib/server/services/orders'

const schema = z.object({
    items: z.array(z.object({ variantId: uuid, quantity: z.coerce.number().int().min(1).max(20) })).min(1).max(30),
    deliveryMethod: z.enum(['DELIVERY', 'PICKUP']).default('DELIVERY'),
    shipState: optStr(4), couponCode: optStr(40),
})
export const POST = route({ body: schema }, async ({ body }) => quote(body))
