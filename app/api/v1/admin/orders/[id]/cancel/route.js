import { route } from '@/lib/server/route'
import { z, optStr } from '@/lib/server/validation'
import { cancelOrder } from '@/lib/server/services/orders'
export const POST = route({ permission: 'orders.cancel', body: z.object({ reason: optStr(500) }) }, async ({ params, body, user }) => cancelOrder(params.id, body, user))
