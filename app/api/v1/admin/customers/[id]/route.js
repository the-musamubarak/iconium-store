import { route } from '@/lib/server/route'
import { z, reqStr, optStr, optEmail, phone, stateCode } from '@/lib/server/validation'
import { getCustomer, updateCustomer } from '@/lib/server/services/admin'
export const GET = route({ permission: 'customers.view' }, async ({ params }) => getCustomer(params.id))
export const PUT = route({ permission: 'customers.manage', body: z.object({ name: reqStr(120, 'Name'), phone, email: optEmail, state: stateCode.optional().nullable(), city: optStr(120), address: optStr(400), notes: optStr(2000) }) },
    async ({ params, body, user }) => updateCustomer(params.id, body, user))
