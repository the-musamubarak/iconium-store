import { route } from '@/lib/server/route'
import { z } from '@/lib/server/validation'
import { requireRecentAuth } from '@/lib/server/auth'
import { forbidden } from '@/lib/server/errors'
import { updateRolePermissions } from '@/lib/server/services/admin'
export const PUT = route({ permission: 'staff.manage', body: z.object({ permissions: z.array(z.string().max(60)).max(100) }) }, async ({ params, body, user }) => {
    if (user.roleKey !== 'OWNER') throw forbidden('Only the owner can change role permissions')
    requireRecentAuth(user)
    return updateRolePermissions(params.id, body.permissions, user)
})
