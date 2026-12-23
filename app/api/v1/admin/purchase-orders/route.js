import { route } from '@/lib/server/route'
import { poSchema } from '@/lib/server/admin-schemas'
import { z, uuid, kobo, posKobo, optStr, dateStr } from '@/lib/server/validation'
import { listPurchaseOrders, savePurchaseOrder } from '@/lib/server/services/purchasing'

export const GET = route({ permission: 'suppliers.view' }, async ({ query }) => listPurchaseOrders({ ...query, page: Number(query.page) || 1 }))
export const POST = route({ permission: 'purchasing.manage', body: poSchema }, async ({ body, user }) => savePurchaseOrder(body, user))
