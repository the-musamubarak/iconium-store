// Applies pending SQL migrations in ./drizzle. Usage: npm run db:migrate
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import { loadEnv } from './load-env.mjs'

loadEnv()
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
if (!url) { console.error('DATABASE_URL is not set'); process.exit(1) }
const connectionUrl = new URL(url)
connectionUrl.searchParams.delete('sslmode')
connectionUrl.searchParams.delete('channel_binding')
const pool = new pg.Pool({ connectionString: connectionUrl.toString(), max: 1, ssl: /neon\.tech/.test(url) ? { rejectUnauthorized: false } : undefined })
await migrate(drizzle(pool), { migrationsFolder: './drizzle' })
console.log('✔ Migrations applied')
await pool.end()
