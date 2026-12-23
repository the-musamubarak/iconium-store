import { route } from '@/lib/server/route'
import { listSerials } from '@/lib/server/services/inventory'
export const GET = route({ permission: 'imei.view' }, async ({ query }) => listSerials({ ...query, page: Number(query.page) || 1 }))
