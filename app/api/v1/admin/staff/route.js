import { route } from '@/lib/server/route'
import { z, reqStr, optStr, email, uuid } from '@/lib/server/validation'
import { requireRecentAuth } from '@/lib/server/auth'
import { listStaff, createStaff } from '@/lib/server/services/admin'
export const GET = route({ permission: 'staff.view' }, async () => listStaff())
export const POST = route({ permission: 'staff.manage', body: z.object({ name: reqStr(120, 'Name'), email, phone: optStr(20), jobTitle: optStr(80), roleId: uuid, password: z.string().max(200) }) },
    async ({ body, user }) => { requireRecentAuth(user); return createStaff(body, user) })
