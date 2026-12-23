import { route } from '@/lib/server/route'
import { listRoles } from '@/lib/server/services/admin'
export const GET = route({ permission: 'staff.view' }, async () => listRoles())
