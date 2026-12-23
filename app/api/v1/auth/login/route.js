import { eq } from 'drizzle-orm'
import { route } from '@/lib/server/route'
import { z, email } from '@/lib/server/validation'
import { db, schema } from '@/lib/server/db'
import { clientInfo, createSession, verifyPassword } from '@/lib/server/auth'
import { rateLimit, rateLimitCheck, rateLimitReset } from '@/lib/server/rate-limit'
import { audit } from '@/lib/server/audit'
import { AppError } from '@/lib/server/errors'

const DUMMY_HASH = 'scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + 'A'.repeat(86) + '=='

export const POST = route({ body: z.object({ email, password: z.string().min(1).max(200) }) }, async ({ body }) => {
    const { ip, userAgent } = await clientInfo()
    await rateLimit(`login-ip:${ip}`, 40, 900)
    await rateLimitCheck(`login-email:${body.email}`, 8, 900) // only failed attempts count
    const user = (await db.select().from(schema.users).where(eq(schema.users.email, body.email)).limit(1))[0]
    const valid = await verifyPassword(body.password, user?.passwordHash || DUMMY_HASH) // constant-ish time even for unknown emails
    const fail = async (reason) => {
        await db.insert(schema.loginEvents).values({ userId: user?.id || null, email: body.email, success: false, reason, ip, userAgent })
        await rateLimit(`login-email:${body.email}`, 1000, 900).catch(() => {})
        throw new AppError('INVALID_LOGIN', reason === 'suspended' ? 'This account is not active. Contact the store owner.' : 'Incorrect email or password', 401)
    }
    if (!user || !valid) await fail('bad_credentials')
    if (user.status !== 'ACTIVE') await fail('suspended')
    await rateLimitReset(`login-email:${body.email}`)
    await createSession(user.id)
    await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, user.id))
    await db.insert(schema.loginEvents).values({ userId: user.id, email: body.email, success: true, ip, userAgent })
    await audit({ actor: user, action: 'auth.login', entityType: 'user', entityId: user.id, ip })
    return { mustChangePassword: user.mustChangePassword }
})
