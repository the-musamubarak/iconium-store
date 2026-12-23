import { route } from '@/lib/server/route'
import { z, reqStr } from '@/lib/server/validation'
import { addOrderNote } from '@/lib/server/services/orders'
export const POST = route({ permission: 'orders.view', body: z.object({ note: reqStr(2000, 'Note'), isInternal: z.boolean().default(true) }) },
    async ({ params, body, user }) => addOrderNote(params.id, body.note, body.isInternal, user))
