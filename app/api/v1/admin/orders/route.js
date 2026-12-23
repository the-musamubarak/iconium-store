import { route } from '@/lib/server/route'
import { adminListOrders } from '@/lib/server/services/orders'
export const GET = route({ permission: 'orders.view' }, async ({ query }) => adminListOrders({ ...query, page: Number(query.page) || 1 }))
