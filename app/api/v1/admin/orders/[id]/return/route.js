import { route } from '@/lib/server/route'
import { z, uuid, optStr } from '@/lib/server/validation'
import { recordReturn } from '@/lib/server/services/orders'
export const POST = route({ permission: 'orders.refund', body: z.object({ orderItemId: uuid, quantity: z.coerce.number().int().min(1).max(100), condition: z.enum(['RESTOCK', 'DAMAGED']), serialUnitId: uuid.optional().nullable(), reason: optStr(500) }) },
    async ({ params, body, user }) => recordReturn(params.id, body, user))
