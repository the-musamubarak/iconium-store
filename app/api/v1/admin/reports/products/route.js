import { route } from '@/lib/server/route'
import { productPerformance, resolveRange } from '@/lib/server/services/finance'
export const GET = route({ permission: 'reports.view' }, async ({ query, user }) => {
    const r = resolveRange(query)
    const rows = await productPerformance(r.from, r.to)
    return user.permissions.includes('finance.view') ? rows : rows.map(({ cost, profit, ...x }) => (void cost, void profit, x))
})
