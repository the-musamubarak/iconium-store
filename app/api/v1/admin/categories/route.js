import { revalidatePath, revalidateTag } from 'next/cache'
import { route } from '@/lib/server/route'
import { categorySchema } from '@/lib/server/admin-schemas'
import { z, reqStr, optStr, uuid } from '@/lib/server/validation'
import { adminListCategories, saveCategory } from '@/lib/server/services/catalog'

export const GET = route({ permission: 'products.view' }, async () => adminListCategories())
export const POST = route({ permission: 'catalog.manage', body: categorySchema }, async ({ body, user }) => { const r = await saveCategory(body, user); revalidateTag('catalog'); revalidatePath('/', 'layout'); return r })
