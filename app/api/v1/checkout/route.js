import { headers } from 'next/headers'
import { route } from '@/lib/server/route'
import { checkoutInput } from '@/lib/server/validation'
import { checkout } from '@/lib/server/services/orders'
import { rateLimit } from '@/lib/server/rate-limit'
import { clientInfo } from '@/lib/server/auth'

/** POST /api/v1/checkout — creates the order, reserves stock, returns { number, accessToken }. Send an Idempotency-Key header. */
export const POST = route({ body: checkoutInput }, async ({ body }) => {
    const { ip } = await clientInfo()
    await rateLimit(`checkout:${ip}`, 12, 600)
    const key = (await headers()).get('idempotency-key')?.slice(0, 80) || null
    return checkout(body, key)
})
