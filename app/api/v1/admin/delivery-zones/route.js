import { route } from '@/lib/server/route'
import { zoneSchema } from '@/lib/server/admin-schemas'
import { listZones, saveZone } from '@/lib/server/services/admin'
export const GET = route({ permission: 'delivery.manage' }, async () => listZones())
export const POST = route({ permission: 'delivery.manage', body: zoneSchema }, async ({ body, user }) => saveZone(body, user))
