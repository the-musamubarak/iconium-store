import { route } from '@/lib/server/route'
import { listInventory } from '@/lib/server/services/inventory'
export const GET = route({ permission: 'inventory.view' }, async ({ query, user }) => {
    const r = await listInventory({ ...query, page: Number(query.page) || 1 })
    if (!user.permissions.includes('finance.view')) { r.costValueKobo = null; r.items = r.items.map(({ cost_kobo, ...x }) => (void cost_kobo, x)) }
    return r
})
