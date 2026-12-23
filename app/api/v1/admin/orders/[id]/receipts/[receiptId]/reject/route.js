import { route } from '@/lib/server/route'
import { z, optStr } from '@/lib/server/validation'
import { rejectReceipt } from '@/lib/server/services/orders'
export const POST = route({ permission: 'orders.confirm_payment', body: z.object({ note: optStr(500) }) },
    async ({ params, body, user }) => rejectReceipt(params.id, params.receiptId, body.note, user))
