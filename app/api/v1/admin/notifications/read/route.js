import { route } from '@/lib/server/route'
import { z, uuid } from '@/lib/server/validation'
import { markNotificationsRead } from '@/lib/server/services/admin'
export const POST = route({ auth: true, body: z.object({ ids: z.array(uuid).max(200) }) }, async ({ user, body }) => { await markNotificationsRead(user, body.ids); return { ok: true } })
