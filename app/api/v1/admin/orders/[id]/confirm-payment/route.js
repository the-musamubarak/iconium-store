import { route } from '@/lib/server/route'
import { z, posKobo, optStr, uuid } from '@/lib/server/validation'
import { confirmPayment } from '@/lib/server/services/orders'
export const POST = route({ permission: 'orders.confirm_payment', body: z.object({
    amountKobo: posKobo, method: z.enum(['BANK_TRANSFER', 'CASH', 'POS', 'OTHER']).default('BANK_TRANSFER'),
    reference: optStr(120), receiptId: uuid.optional().nullable(), note: optStr(500),
}) }, async ({ params, body, user }) => confirmPayment(params.id, body, user))
