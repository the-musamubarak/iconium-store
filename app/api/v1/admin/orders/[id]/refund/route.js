import { route } from '@/lib/server/route'
import { z, posKobo, reqStr, optStr } from '@/lib/server/validation'
import { recordRefund } from '@/lib/server/services/orders'
import { requireRecentAuth } from '@/lib/server/auth'
export const POST = route({ permission: 'orders.refund', body: z.object({ amountKobo: posKobo, reason: reqStr(500, 'Reason'), method: optStr(60), reference: optStr(120) }) },
    async ({ params, body, user }) => { requireRecentAuth(user); return recordRefund(params.id, body, user) })
