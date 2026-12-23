import { route } from '@/lib/server/route'
import { z, optStr, uuid } from '@/lib/server/validation'
import { requireRecentAuth } from '@/lib/server/auth'
import { getStaff, updateStaff } from '@/lib/server/services/admin'
export const GET = route({ permission: 'staff.view' }, async ({ params }) => getStaff(params.id))
export const PUT = route({ permission: 'staff.manage', body: z.object({
    name: z.string().trim().min(1).max(120).optional(), phone: optStr(20), jobTitle: optStr(80), roleId: uuid.optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED']).optional(),
    overrides: z.array(z.object({ permission: z.string().max(60), effect: z.enum(['GRANT', 'DENY']) })).max(100).optional(),
}) }, async ({ params, body, user }) => { requireRecentAuth(user); return updateStaff(params.id, body, user) })
