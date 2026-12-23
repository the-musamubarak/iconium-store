import { route } from '@/lib/server/route'
import { notFound } from '@/lib/server/errors'
import { getProductBySlug } from '@/lib/server/services/catalog'

export const GET = route({}, async ({ params }) => {
    const p = await getProductBySlug(params.slug)
    if (!p) throw notFound('Product')
    const { costKobo, ...safe } = p // never expose cost
    void costKobo
    return safe
})
