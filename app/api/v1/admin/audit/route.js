import { route } from '@/lib/server/route'
import { listAudit } from '@/lib/server/services/admin'
export const GET = route({ permission: 'audit.view' }, async ({ query }) => listAudit({ ...query, page: Number(query.page) || 1 }))
