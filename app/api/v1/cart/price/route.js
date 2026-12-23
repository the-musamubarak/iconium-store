import { route } from '@/lib/server/route'
import { z, uuid } from '@/lib/server/validation'
import { priceCart } from '@/lib/server/services/catalog'

/** POST /api/v1/cart/price { items: [{ variantId }] } -> current prices & stock from the database */
export const POST = route({ body: z.object({ items: z.array(z.object({ variantId: uuid })).max(50) }) }, async ({ body }) => priceCart(body.items))
