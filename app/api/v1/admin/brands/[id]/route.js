import { revalidatePath, revalidateTag } from 'next/cache'
import { route } from '@/lib/server/route'
import { brandSchema } from '@/lib/server/admin-schemas'
import { saveBrand } from '@/lib/server/services/catalog'
export const PUT = route({ permission: 'catalog.manage', body: brandSchema }, async ({ params, body, user }) => { const r = await saveBrand(body, user, params.id); revalidateTag('catalog'); revalidatePath('/', 'layout'); return r })
