import { route } from '@/lib/server/route'
import { getPublicZones } from '@/lib/server/services/admin'
export const GET = route({}, async () => getPublicZones())
