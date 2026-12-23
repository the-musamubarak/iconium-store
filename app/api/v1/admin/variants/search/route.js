import { route } from '@/lib/server/route'
import { searchVariants } from '@/lib/server/services/catalog'
export const GET = route({ permission: 'products.view' }, async ({ query, user }) => {
    const rows = await searchVariants(query.q || '', { limit: 25 })
    return user.permissions.includes('finance.view') ? rows : rows.map(({ cost_kobo, ...r }) => (void cost_kobo, r))
})
