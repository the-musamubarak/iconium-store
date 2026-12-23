import { revalidatePath, revalidateTag } from 'next/cache'
import { route } from '@/lib/server/route'
import { brandSchema } from '@/lib/server/admin-schemas'
import { z, reqStr, optStr } from '@/lib/server/validation'
import { adminListBrands, saveBrand } from '@/lib/server/services/catalog'

export const GET = route({ permission: 'products.view' }, async () => adminListBrands())
export const POST = route({ permission: 'catalog.manage', body: brandSchema }, async ({ body, user }) => { const r = await saveBrand(body, user); revalidateTag('catalog'); revalidatePath('/', 'layout'); return r })
