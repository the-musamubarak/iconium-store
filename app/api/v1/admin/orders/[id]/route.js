import { route } from '@/lib/server/route'
import { adminGetOrder } from '@/lib/server/services/orders'
export const GET = route({ permission: 'orders.view' }, async ({ params, user }) => {
    const o = await adminGetOrder(params.id)
    if (!user.permissions.includes('finance.view')) o.items = o.items.map(({ unitCostKobo, ...i }) => (void unitCostKobo, i))
    return o
})
