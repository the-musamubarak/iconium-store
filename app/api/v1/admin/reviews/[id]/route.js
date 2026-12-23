import { revalidatePath } from 'next/cache'
import { route } from '@/lib/server/route'
import { z } from '@/lib/server/validation'
import { moderateReview } from '@/lib/server/services/admin'
export const PATCH = route({ permission: 'reviews.manage', body: z.object({ status: z.enum(['APPROVED', 'REJECTED', 'PENDING']) }) }, async ({ params, body, user }) => {
    const r = await moderateReview(params.id, body.status, user); revalidatePath('/', 'layout'); return r
})
