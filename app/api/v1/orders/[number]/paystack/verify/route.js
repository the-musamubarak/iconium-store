import { route } from '@/lib/server/route'
import { z } from '@/lib/server/validation'
import { settlePaystackPayment, getOrderByToken } from '@/lib/server/services/orders'
import { notFound, badRequest } from '@/lib/server/errors'

/** POST /api/v1/orders/:number/paystack/verify — { token, reference }. Called when Paystack sends the customer back. */
export const POST = route({ body: z.object({ token: z.string().min(10).max(100), reference: z.string().min(5).max(100) }) }, async ({ params, body }) => {
    const order = await getOrderByToken(params.number, body.token)
    if (!order) throw notFound('Order')
    if (!body.reference.toUpperCase().startsWith(order.number + '-')) throw badRequest('This payment reference does not belong to this order')
    const r = await settlePaystackPayment(body.reference, { source: 'redirect' })
    return { status: r.status }
})
