import { revalidateTag } from 'next/cache'
import { route } from '@/lib/server/route'
import { productInput } from '@/lib/server/validation'
import { adminListProducts, saveProduct } from '@/lib/server/services/catalog'

export const GET = route({ permission: 'products.view' }, async ({ query }) => adminListProducts({ ...query, page: Number(query.page) || 1 }))
export const POST = route({ permission: 'products.create', body: productInput }, async ({ body, user }) => {
    if (!user.permissions.includes('finance.view')) body.variants.forEach((v) => { v.costKobo = null })
    const r = await saveProduct(body, user)
    revalidateTag('catalog')
    return r
})
