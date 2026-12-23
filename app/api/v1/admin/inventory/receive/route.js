import { route } from '@/lib/server/route'
import { z, uuid, kobo, optStr } from '@/lib/server/validation'
import { receiveStock } from '@/lib/server/services/inventory'

const unit = z.object({ imei1: optStr(20), imei2: optStr(20), serialNumber: optStr(64), notes: optStr(300) })
export const POST = route({ permission: 'inventory.receive', body: z.object({
    variantId: uuid, quantity: z.coerce.number().int().min(0).max(10000).default(0), unitCostKobo: kobo, units: z.array(unit).max(500).default([]),
    type: z.enum(['OPENING', 'RECEIPT']).default('RECEIPT'), reason: optStr(300),
}) }, async ({ body, user }) => receiveStock({ ...body, refType: 'manual' }, user))
