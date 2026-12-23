import { route } from '@/lib/server/route'
import { listNotifications } from '@/lib/server/services/admin'
export const GET = route({ auth: true }, async ({ user }) => listNotifications(user))
