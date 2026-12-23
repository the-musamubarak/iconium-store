import 'server-only'
import { sql } from 'drizzle-orm'
import { db } from './db'
import { AppError } from './errors'

/** Fixed-window rate limit stored in Postgres (works on serverless without Redis). */
export async function rateLimit(key, limit, windowSeconds) {
    const res = await db.execute(sql`
        insert into rate_limits (key, count, window_start) values (${key}, 1, now())
        on conflict (key) do update set
          count = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) then 1 else rate_limits.count + 1 end,
          window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) then now() else rate_limits.window_start end
        returning count`)
    const count = Number(res.rows[0].count)
    if (count > limit) throw new AppError('RATE_LIMITED', 'Too many attempts. Please wait a few minutes and try again.', 429)
}

/** Throw if `key` is already at its limit (does not count this attempt). */
export async function rateLimitCheck(key, limit, windowSeconds) {
    const res = await db.execute(sql`select count from rate_limits where key = ${key} and window_start >= now() - make_interval(secs => ${windowSeconds})`)
    if (res.rows[0] && Number(res.rows[0].count) >= limit) throw new AppError('RATE_LIMITED', 'Too many failed attempts. Please wait 15 minutes and try again.', 429)
}
export async function rateLimitReset(key) {
    await db.execute(sql`delete from rate_limits where key = ${key}`)
}
