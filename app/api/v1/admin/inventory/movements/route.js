import { route } from '@/lib/server/route'
import { listMovements } from '@/lib/server/services/inventory'
export const GET = route({ permission: 'inventory.view' }, async ({ query }) => listMovements({ ...query, page: Number(query.page) || 1 }))
