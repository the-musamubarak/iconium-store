import { route } from '@/lib/server/route'
import { poSchema } from '@/lib/server/admin-schemas'
import { getPurchaseOrder, savePurchaseOrder } from '@/lib/server/services/purchasing'
export const GET = route({ permission: 'suppliers.view' }, async ({ params }) => getPurchaseOrder(params.id))
export const PUT = route({ permission: 'purchasing.manage', body: poSchema }, async ({ params, body, user }) => savePurchaseOrder(body, user, params.id))
