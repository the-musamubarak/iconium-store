import { route } from '@/lib/server/route'
import { z, uuid, optStr } from '@/lib/server/validation'
import { submitReview } from '@/lib/server/services/orders'
import { rateLimit } from '@/lib/server/rate-limit'
import { clientInfo } from '@/lib/server/auth'

const schema = z.object({ token: z.string().min(10).max(80), productId: uuid, rating: z.coerce.number().int().min(1).max(5), title: optStr(120), body: optStr(2000) })
export const POST = route({ body: schema }, async ({ body, params }) => {
    const { ip } = await clientInfo()
    await rateLimit(`review:${ip}`, 10, 3600)
    return submitReview({ number: params.number, ...body })
})
