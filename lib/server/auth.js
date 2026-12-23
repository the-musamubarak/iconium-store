import 'server-only'
import crypto from 'node:crypto'
import { promisify } from 'node:util'
import { cookies, headers } from 'next/headers'
import { and, eq, gt, isNull, sql } from 'drizzle-orm'
import { db, schema } from './db'
import { unauthorized, forbidden, AppError } from './errors'

const scrypt = promisify(crypto.scrypt)
const S = { N: 32768, r: 8, p: 1, keylen: 64, maxmem: 96 * 1024 * 1024 }
export const SESSION_COOKIE = process.env.NODE_ENV === 'production' ? '__Host-icn_session' : 'icn_session'
const SESSION_DAYS = 7
const REAUTH_MINUTES = 15

export async function hashPassword(password) {
    const salt = crypto.randomBytes(16)
    const hash = await scrypt(password, salt, S.keylen, { N: S.N, r: S.r, p: S.p, maxmem: S.maxmem })
    return `scrypt$${S.N}$${S.r}$${S.p}$${salt.toString('base64')}$${hash.toString('base64')}`
}
export async function verifyPassword(password, stored) {
    try {
        const [alg, N, r, p, saltB64, hashB64] = String(stored).split('$')
        if (alg !== 'scrypt') return false
        const expected = Buffer.from(hashB64, 'base64')
        const actual = await scrypt(password, Buffer.from(saltB64, 'base64'), expected.length, { N: +N, r: +r, p: +p, maxmem: S.maxmem })
        return crypto.timingSafeEqual(actual, expected)
    } catch { return false }
}
export function validatePasswordStrength(pw) {
    if (typeof pw !== 'string' || pw.length < 10) return 'Password must be at least 10 characters'
    if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Password must contain letters and numbers'
    return null
}

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url')

export async function clientInfo() {
    const h = await headers()
    const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'unknown'
    return { ip, userAgent: (h.get('user-agent') || '').slice(0, 300) }
}

export async function createSession(userId) {
    const token = randomToken()
    const { ip, userAgent } = await clientInfo()
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5)
    await db.insert(schema.sessions).values({ tokenHash: sha256(token), userId, ip, userAgent, expiresAt })
    const jar = await cookies()
    jar.set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', expires: expiresAt })
}

export async function destroySession() {
    const jar = await cookies()
    const token = jar.get(SESSION_COOKIE)?.value
    if (token) await db.update(schema.sessions).set({ revokedAt: new Date() }).where(eq(schema.sessions.tokenHash, sha256(token)))
    jar.delete(SESSION_COOKIE)
}

export async function revokeAllSessions(userId, exceptSessionId) {
    await db.update(schema.sessions).set({ revokedAt: new Date() })
        .where(and(eq(schema.sessions.userId, userId), isNull(schema.sessions.revokedAt), exceptSessionId ? sql`${schema.sessions.id} <> ${exceptSessionId}` : undefined))
}

/** Effective permissions = role permissions + GRANT overrides − DENY overrides */
export async function loadPermissions(userId, roleId, roleKey) {
    const [rp, ov] = await Promise.all([
        db.select({ p: schema.rolePermissions.permission }).from(schema.rolePermissions).where(eq(schema.rolePermissions.roleId, roleId)),
        db.select().from(schema.userPermissionOverrides).where(eq(schema.userPermissionOverrides.userId, userId)),
    ])
    const set = new Set(rp.map((r) => r.p))
    for (const o of ov) o.effect === 'GRANT' ? set.add(o.permission) : set.delete(o.permission)
    if (roleKey === 'OWNER') { const { ALL_PERMISSIONS } = await import('@/lib/permissions'); ALL_PERMISSIONS.forEach((p) => set.add(p)) }
    return [...set]
}

/** Returns the signed-in staff user (with permissions) or null. */
export async function getCurrentUser() {
    const jar = await cookies()
    const token = jar.get(SESSION_COOKIE)?.value
    if (!token) return null
    const rows = await db.select({
        sessionId: schema.sessions.id, reauthAt: schema.sessions.reauthAt, lastSeenAt: schema.sessions.lastSeenAt,
        id: schema.users.id, name: schema.users.name, email: schema.users.email, status: schema.users.status,
        mustChangePassword: schema.users.mustChangePassword, roleId: schema.users.roleId, roleKey: schema.roles.key, roleName: schema.roles.name,
    }).from(schema.sessions)
        .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
        .innerJoin(schema.roles, eq(schema.roles.id, schema.users.roleId))
        .where(and(eq(schema.sessions.tokenHash, sha256(token)), isNull(schema.sessions.revokedAt), gt(schema.sessions.expiresAt, new Date())))
        .limit(1)
    const u = rows[0]
    if (!u || u.status !== 'ACTIVE') return null
    if (Date.now() - new Date(u.lastSeenAt).getTime() > 5 * 60e3) {
        db.update(schema.sessions).set({ lastSeenAt: new Date() }).where(eq(schema.sessions.id, u.sessionId)).catch(() => {})
    }
    u.permissions = await loadPermissions(u.id, u.roleId, u.roleKey)
    return u
}

/** For API routes: require a staff session and (optionally) a permission. */
export async function requireUser(permission, { allowPasswordChange = false } = {}) {
    const user = await getCurrentUser()
    if (!user) throw unauthorized()
    if (user.mustChangePassword && !allowPasswordChange) throw new AppError('PASSWORD_CHANGE_REQUIRED', 'You must change your temporary password first', 403)
    const perms = Array.isArray(permission) ? permission : permission ? [permission] : []
    for (const p of perms) if (!user.permissions.includes(p)) throw forbidden()
    return user
}

/** Sensitive actions require the password to have been re-entered recently. */
export function requireRecentAuth(user) {
    if (Date.now() - new Date(user.reauthAt).getTime() > REAUTH_MINUTES * 60e3) {
        throw new AppError('REAUTH_REQUIRED', 'Please confirm your password to continue', 401)
    }
}
export async function markReauth(sessionId) {
    await db.update(schema.sessions).set({ reauthAt: new Date() }).where(eq(schema.sessions.id, sessionId))
}
