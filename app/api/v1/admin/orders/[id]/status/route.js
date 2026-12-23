import { route } from '@/lib/server/route'
import { z, optStr } from '@/lib/server/validation'
import { updateOrderStatus } from '@/lib/server/services/orders'
import { forbidden } from '@/lib/server/errors'

const schema = z.object({
    status: z.enum(['PROCESSING', 'READY_FOR_DISPATCH', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'CONFIRMED']),
    note: optStr(1000), trackingRef: optStr(120),
    serials: z.record(z.string(), z.array(z.string().max(64)).max(50)).optional(),
})
export const POST = route({ permission: 'orders.update', body: schema }, async ({ params, body, user }) => {
    if (body.status === 'CANCELLED' && !user.permissions.includes('orders.cancel')) throw forbidden()
    return updateOrderStatus(params.id, body, user)
})
