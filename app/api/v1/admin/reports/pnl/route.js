import { route } from '@/lib/server/route'
import { profitAndLoss, resolveRange, expensesByCategory } from '@/lib/server/services/finance'
export const GET = route({ permission: 'finance.view' }, async ({ query }) => {
    const r = resolveRange(query)
    const [pnl, expenses] = await Promise.all([profitAndLoss(r.from, r.to), expensesByCategory(r.from, r.to)])
    return { ...pnl, expensesByCategory: expenses }
})
