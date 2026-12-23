import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { route } from '@/lib/server/route'
import { couponSchema } from '@/lib/server/admin-schemas'
import { saveCoupon, setCouponActive } from '@/lib/server/services/admin'
export const PUT = route({ permission: 'coupons.manage', body: couponSchema }, async ({ params, body, user }) => { const r = await saveCoupon(body, user, params.id); revalidatePath('/', 'layout'); return r })
// Quick on/off from the coupons list.
export const PATCH = route({ permission: 'coupons.manage', body: z.object({ isActive: z.boolean() }) }, async ({ params, body, user }) => { const r = await setCouponActive(params.id, body.isActive, user); revalidatePath('/', 'layout'); return r })
