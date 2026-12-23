import { route } from '@/lib/server/route'
import { supplierSchema } from '@/lib/server/admin-schemas'
import { getSupplier, saveSupplier } from '@/lib/server/services/purchasing'
export const GET = route({ permission: 'suppliers.view' }, async ({ params }) => getSupplier(params.id))
export const PUT = route({ permission: 'suppliers.manage', body: supplierSchema }, async ({ params, body, user }) => saveSupplier(body, user, params.id))
