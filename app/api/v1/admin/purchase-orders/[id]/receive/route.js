import { route } from '@/lib/server/route'
import { z, uuid, optStr } from '@/lib/server/validation'
import { receivePurchaseOrder } from '@/lib/server/services/purchasing'
import { forbidden } from '@/lib/server/errors'
const unit = z.object({ imei1: optStr(20), imei2: optStr(20), serialNumber: optStr(64) })
export const POST = route({ permission: 'purchasing.manage', body: z.object({ items: z.array(z.object({ itemId: uuid, quantity: z.coerce.number().int().min(0).max(10000).default(0), units: z.array(unit).max(500).default([]) })).min(1) }) },
    async ({ params, body, user }) => {
        if (!user.permissions.includes('inventory.receive')) throw forbidden('You need stock receiving permission')
        return receivePurchaseOrder(params.id, body.items, user)
    })
