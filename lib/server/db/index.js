import 'server-only'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import * as schema from './schema'

// Return BIGINT/NUMERIC aggregates as JS numbers (kobo values stay well within 2^53).
pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)))
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)))

const globalForDb = globalThis
function createPool() {
    const url = process.env.DATABASE_URL
    if (!url) throw new Error('DATABASE_URL is not set')
    const needsSsl = /neon\.tech|supabase\.co/.test(url)
    const connectionUrl = new URL(url)
    connectionUrl.searchParams.delete('sslmode')
    connectionUrl.searchParams.delete('channel_binding')
    const p = new pg.Pool({
        connectionString: connectionUrl.toString(),
        // Pages run up to ~8 queries in parallel; 10 avoids queueing. Neon's pooler accepts far more.
        max: Number(process.env.DB_POOL_MAX || 10),
        // Opening a TLS connection to Neon costs ~2s from Nigeria, so keep idle connections around.
        // 4 minutes stays just under Neon Free's 5-minute auto-suspend, so we close them before Neon does.
        idleTimeoutMillis: Number(process.env.DB_IDLE_TIMEOUT_MS || 240_000),
        connectionTimeoutMillis: 15_000,
        keepAlive: true,
        keepAliveInitialDelayMillis: 10_000,
        ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    })
    // If Neon drops an idle connection (e.g. compute suspended), discard it instead of crashing the server.
    p.on('error', (err) => console.warn('[db] idle connection closed:', err.message))
    return p
}

export const pool = globalForDb.__iconiumPool ?? createPool()
if (process.env.NODE_ENV !== 'production') globalForDb.__iconiumPool = pool

export const db = drizzle(pool, { schema })
export { schema }
