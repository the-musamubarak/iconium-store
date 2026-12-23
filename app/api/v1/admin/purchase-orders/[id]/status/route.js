import { route } from '@/lib/server/route'
import { z } from '@/lib/server/validation'
import { setPurchaseOrderStatus } from '@/lib/server/services/purchasing'
export const POST = route({ permission: 'purchasing.manage', body: z.object({ status: z.enum(['ORDERED', 'CANCELLED', 'RECEIVED']) }) },
    async ({ params, body, user }) => setPurchaseOrderStatus(params.id, body.status, user))
