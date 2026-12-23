import { route } from '@/lib/server/route'
import { availableSerials } from '@/lib/server/services/inventory'
/** GET ?variantIds=a,b,c -> AVAILABLE IMEI units for those variants */
export const GET = route({ permission: 'imei.view' }, async ({ query }) => {
    const ids = String(query.variantIds || '').split(',').filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 50)
    return availableSerials(ids)
})
