import { route } from '@/lib/server/route'
import { z, optEmail } from '@/lib/server/validation'
import { startPaystackPayment } from '@/lib/server/services/orders'
import { rateLimit } from '@/lib/server/rate-limit'
import { clientInfo } from '@/lib/server/auth'

const siteOrigin = (req) => (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_SITE_URL ? process.env.NEXT_PUBLIC_SITE_URL : new URL(req.url).origin).replace(/\/$/, '')

/** POST /api/v1/orders/:number/paystack — { token, email? } → { authorizationUrl } to redirect the customer to Paystack. */
export const POST = route({ body: z.object({ token: z.string().min(10).max(100), email: optEmail }) }, async ({ req, params, body }) => {
    const { ip } = await clientInfo()
    await rateLimit(`paystack-init:${ip}`, 10, 600)
    return startPaystackPayment({ number: params.number, token: body.token, email: body.email }, siteOrigin(req))
})
