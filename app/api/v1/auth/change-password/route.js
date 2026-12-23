import { eq } from 'drizzle-orm'
import { route } from '@/lib/server/route'
import { z } from '@/lib/server/validation'
import { db, schema } from '@/lib/server/db'
import { hashPassword, verifyPassword, validatePasswordStrength, revokeAllSessions, markReauth } from '@/lib/server/auth'
import { badRequest } from '@/lib/server/errors'
import { audit } from '@/lib/server/audit'

export const POST = route({ auth: true, allowPasswordChange: true, body: z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().max(200) }) }, async ({ body, user }) => {
    const row = (await db.select().from(schema.users).where(eq(schema.users.id, user.id)))[0]
    if (!(await verifyPassword(body.currentPassword, row.passwordHash))) throw badRequest('Current password is incorrect')
    const err = validatePasswordStrength(body.newPassword)
    if (err) throw badRequest(err)
    if (body.currentPassword === body.newPassword) throw badRequest('Choose a different password')
    await db.update(schema.users).set({ passwordHash: await hashPassword(body.newPassword), mustChangePassword: false, updatedAt: new Date() }).where(eq(schema.users.id, user.id))
    await revokeAllSessions(user.id, user.sessionId)
    await markReauth(user.sessionId)
    await audit({ actor: user, action: 'auth.password_change', entityType: 'user', entityId: user.id })
    return { ok: true }
})
