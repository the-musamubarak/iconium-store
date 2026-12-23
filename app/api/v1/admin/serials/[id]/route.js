import { route } from '@/lib/server/route'
import { z, optStr } from '@/lib/server/validation'
import { setSerialStatus } from '@/lib/server/services/inventory'
export const PATCH = route({ permission: 'imei.manage', body: z.object({ status: z.enum(['AVAILABLE', 'DAMAGED']), reason: optStr(300) }) },
    async ({ params, body, user }) => setSerialStatus(params.id, body.status, body.reason, user))
