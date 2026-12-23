import { route } from '@/lib/server/route'
import { notFound } from '@/lib/server/errors'
import { getOrderByToken } from '@/lib/server/services/orders'

/** GET /api/v1/orders/ICN-2026-000001?t=<accessToken> */
export const GET = route({}, async ({ params, query }) => {
    const o = await getOrderByToken(params.number, query.t)
    if (!o) throw notFound('Order')
    return o
})
