// Integration tests use a separate database: TEST_DATABASE_URL (default: local iconium_test). It is reset on every run.
import { execSync } from 'node:child_process'
import pg from 'pg'

export default async function setup() {
    const url = process.env.TEST_DATABASE_URL || 'postgres://iconium:iconium_dev@localhost:5432/iconium_test'
    process.env.TEST_DATABASE_URL = url
    const admin = new pg.Client({ connectionString: url.replace(/\/[^/]+$/, '/postgres') })
    await admin.connect()
    const name = url.split('/').pop()
    await admin.query(`drop database if exists ${name} with (force)`)
    await admin.query(`create database ${name}`)
    await admin.end()
    const env = { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url, SEED_OWNER_EMAIL: 'owner@test.local', SEED_OWNER_PASSWORD: 'TestOwner123' }
    execSync('node scripts/migrate.mjs && node --no-warnings scripts/seed.mjs --demo', { env, stdio: 'pipe' })
}
