import { route } from '@/lib/server/route'
import { listProducts } from '@/lib/server/services/catalog'

/** GET /api/v1/products?q=&category=&brand=&min=&max=&sort=&page=&perPage=&inStock=1 */
export const GET = route({}, async ({ query }) => listProducts({ ...query, inStock: query.inStock === '1', featured: query.featured === '1', newArrival: query.newArrival === '1' }))
