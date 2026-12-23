import { route } from '@/lib/server/route'
import { supplierSchema } from '@/lib/server/admin-schemas'
import { z, reqStr, optStr, optEmail } from '@/lib/server/validation'
import { listSuppliers, saveSupplier } from '@/lib/server/services/purchasing'

export const GET = route({ permission: 'suppliers.view' }, async ({ query }) => listSuppliers(query))
export const POST = route({ permission: 'suppliers.manage', body: supplierSchema }, async ({ body, user }) => saveSupplier(body, user))
