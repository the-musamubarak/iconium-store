import { route } from '@/lib/server/route'
import { z } from '@/lib/server/validation'
import { requireRecentAuth } from '@/lib/server/auth'
import { resetStaffPassword } from '@/lib/server/services/admin'
export const POST = route({ permission: 'staff.manage', body: z.object({ password: z.string().max(200) }) },
    async ({ params, body, user }) => { requireRecentAuth(user); return resetStaffPassword(params.id, body.password, user) })
