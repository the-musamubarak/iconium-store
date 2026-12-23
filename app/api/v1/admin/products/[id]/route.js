import { revalidatePath, revalidateTag } from 'next/cache'
import { route } from '@/lib/server/route'
import { forbidden } from '@/lib/server/errors'
import { z, productInput } from '@/lib/server/validation'
import { adminGetProduct, saveProduct, setProductStatus } from '@/lib/server/services/catalog'

export const GET = route({ permission: 'products.view' }, async ({ params, user }) => {
    const p = await adminGetProduct(params.id)
    if (!user.permissions.includes('finance.view')) p.variants = p.variants.map(({ costKobo, ...v }) => (void costKobo, v))
    return p
})
export const PUT = route({ permission: 'products.update', body: productInput }, async ({ params, body, user }) => {
    if (body.status === 'ARCHIVED' && !user.permissions.includes('products.delete')) body.status = 'DRAFT'
    const r = await saveProduct(body, user, params.id)
    revalidatePath(`/p/${r.slug}`); revalidatePath('/'); revalidateTag('catalog')
    return r
})
export const PATCH = route({ permission: 'products.update', body: z.object({ status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']) }) }, async ({ params, body, user }) => {
    if (body.status === 'ARCHIVED' && !user.permissions.includes('products.delete')) throw forbidden('You do not have permission to archive products')
    const r = await setProductStatus(params.id, body.status, user)
    revalidatePath(`/p/${r.slug}`); revalidatePath('/'); revalidateTag('catalog')
    return r
})
