import { revalidatePath } from 'next/cache'
import { route } from '@/lib/server/route'
import { couponSchema } from '@/lib/server/admin-schemas'
import { listCoupons, saveCoupon } from '@/lib/server/services/admin'
export const GET = route({ permission: 'coupons.manage' }, async () => listCoupons())
export const POST = route({ permission: 'coupons.manage', body: couponSchema }, async ({ body, user }) => { const r = await saveCoupon(body, user); revalidatePath('/', 'layout'); return r })
