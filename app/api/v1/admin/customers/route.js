import { route } from '@/lib/server/route'
import { listCustomers } from '@/lib/server/services/admin'
export const GET = route({ permission: 'customers.view' }, async ({ query }) => listCustomers({ ...query, page: Number(query.page) || 1 }))
