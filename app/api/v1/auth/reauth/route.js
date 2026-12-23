import { eq } from 'drizzle-orm'
import { route } from '@/lib/server/route'
import { z } from '@/lib/server/validation'
import { db, schema } from '@/lib/server/db'
import { verifyPassword, markReauth } from '@/lib/server/auth'
import { rateLimit } from '@/lib/server/rate-limit'
import { AppError } from '@/lib/server/errors'

/** Re-enter password before sensitive actions (staff management, settings, refunds). */
export const POST = route({ auth: true, body: z.object({ password: z.string().min(1).max(200) }) }, async ({ body, user }) => {
    await rateLimit(`reauth:${user.id}`, 8, 900)
    const row = (await db.select().from(schema.users).where(eq(schema.users.id, user.id)))[0]
    if (!(await verifyPassword(body.password, row.passwordHash))) throw new AppError('INVALID_PASSWORD', 'Incorrect password', 401)
    await markReauth(user.sessionId)
    return { ok: true }
})
