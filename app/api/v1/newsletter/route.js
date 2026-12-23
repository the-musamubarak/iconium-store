import { route } from '@/lib/server/route'
import { z, email } from '@/lib/server/validation'
import { db, schema } from '@/lib/server/db'
import { rateLimit } from '@/lib/server/rate-limit'
import { clientInfo } from '@/lib/server/auth'

export const POST = route({ body: z.object({ email }) }, async ({ body }) => {
    const { ip } = await clientInfo()
    await rateLimit(`newsletter:${ip}`, 5, 3600)
    await db.insert(schema.subscribers).values({ email: body.email }).onConflictDoNothing()
    return { subscribed: true }
})
