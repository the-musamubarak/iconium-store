import { route } from '@/lib/server/route'
import { zoneSchema } from '@/lib/server/admin-schemas'
import { saveZone } from '@/lib/server/services/admin'
export const PUT = route({ permission: 'delivery.manage', body: zoneSchema }, async ({ params, body, user }) => saveZone(body, user, params.id))
