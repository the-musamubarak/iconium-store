import { route } from '@/lib/server/route'
import { z, posKobo, optStr, uuid, dateStr } from '@/lib/server/validation'
import { recordSupplierPayment } from '@/lib/server/services/purchasing'
export const POST = route({ permission: 'supplier_payments.manage', body: z.object({ amountKobo: posKobo, method: optStr(60), reference: optStr(120), paidAt: dateStr, purchaseOrderId: uuid.optional().nullable(), notes: optStr(500) }) },
    async ({ params, body, user }) => recordSupplierPayment({ ...body, supplierId: params.id }, user))
