import { route } from '@/lib/server/route'
import { dashboard } from '@/lib/server/services/finance'
import { stripFinance } from '@/lib/server/admin-schemas'
export const GET = route({ permission: 'dashboard.view' }, async ({ query, user }) => {
    const d = await dashboard(query)
    if (!user.permissions.includes('finance.view')) stripFinance(d)
    return d
})
