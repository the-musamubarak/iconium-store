import { route } from '@/lib/server/route'
import { listReviews } from '@/lib/server/services/admin'
export const GET = route({ permission: 'reviews.manage' }, async ({ query }) => listReviews(query))
