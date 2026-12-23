import { revalidatePath, revalidateTag } from 'next/cache'
import { route } from '@/lib/server/route'
import { categorySchema } from '@/lib/server/admin-schemas'
import { saveCategory } from '@/lib/server/services/catalog'
export const PUT = route({ permission: 'catalog.manage', body: categorySchema }, async ({ params, body, user }) => { const r = await saveCategory(body, user, params.id); revalidateTag('catalog'); revalidatePath('/', 'layout'); return r })
