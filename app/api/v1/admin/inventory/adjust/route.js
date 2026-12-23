import { route } from '@/lib/server/route'
import { z, uuid, reqStr } from '@/lib/server/validation'
import { adjustStock } from '@/lib/server/services/inventory'
export const POST = route({ permission: 'inventory.adjust', body: z.object({ variantId: uuid, delta: z.coerce.number().int(), reason: reqStr(300, 'Reason'), toDamaged: z.boolean().default(false) }) },
    async ({ body, user }) => adjustStock(body, user))
