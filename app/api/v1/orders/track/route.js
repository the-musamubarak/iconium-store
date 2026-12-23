import { route } from '@/lib/server/route'
import { z } from '@/lib/server/validation'
import { notFound } from '@/lib/server/errors'
import { trackOrder } from '@/lib/server/services/orders'
import { rateLimit } from '@/lib/server/rate-limit'
import { clientInfo } from '@/lib/server/auth'

/** POST { number, phone } -> order status (requires the phone number used at checkout) */
export const POST = route({ body: z.object({ number: z.string().trim().min(5).max(30), phone: z.string().trim().min(7).max(20) }) }, async ({ body }) => {
    const { ip } = await clientInfo()
    await rateLimit(`track:${ip}`, 20, 600)
    const o = await trackOrder(body.number, body.phone)
    if (!o) throw notFound('No order matches that number and phone')
    return { number: o.number, accessToken: o.accessToken }
})
