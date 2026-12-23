// Seed script. Usage:
//   npm run db:seed          -> roles & permissions, owner account, store settings, delivery zones, categories, brands, expense categories
//   npm run db:seed -- --demo -> also sample products with stock & test IMEIs (development / demo only)
// Safe to re-run: existing rows are left alone (upserts by unique key).
import crypto from 'node:crypto'
import { promisify } from 'node:util'
import pg from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { eq, sql } from 'drizzle-orm'
import { loadEnv } from './load-env.mjs'
import * as s from '../lib/server/db/schema.js'
import { DEFAULT_ROLES } from '../lib/permissions.js'
import { loadDemoCatalogue } from './demo-catalogue.mjs'

loadEnv()
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
if (!url) { console.error('DATABASE_URL is not set'); process.exit(1) }
const connectionUrl = new URL(url)
connectionUrl.searchParams.delete('sslmode')
connectionUrl.searchParams.delete('channel_binding')
const pool = new pg.Pool({ connectionString: connectionUrl.toString(), max: 2, ssl: /neon\.tech/.test(url) ? { rejectUnauthorized: false } : undefined })
const db = drizzle(pool)
const DEMO = process.argv.includes('--demo') || process.env.SEED_DEMO === 'true'

const scrypt = promisify(crypto.scrypt)
async function hashPassword(pw) {
    const salt = crypto.randomBytes(16)
    const hash = await scrypt(pw, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 })
    return `scrypt$32768$8$1$${salt.toString('base64')}$${hash.toString('base64')}`
}
const slugify = (x) => x.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const K = (naira) => Math.round(naira * 100)

// ---------- roles ----------
const roleIds = {}
for (const r of DEFAULT_ROLES) {
    const row = (await db.insert(s.roles).values({ key: r.key, name: r.name, description: r.description, isSystem: true })
        .onConflictDoUpdate({ target: s.roles.key, set: { name: r.name, description: r.description } }).returning())[0]
    roleIds[r.key] = row.id
    const existing = await db.select().from(s.rolePermissions).where(eq(s.rolePermissions.roleId, row.id))
    if (!existing.length) await db.insert(s.rolePermissions).values(r.permissions.map((permission) => ({ roleId: row.id, permission })))
}
console.log('✔ roles & permissions')

// ---------- owner ----------
const ownerEmail = (process.env.SEED_OWNER_EMAIL || '').trim().toLowerCase()
const ownerPassword = process.env.SEED_OWNER_PASSWORD || ''
if (ownerEmail && ownerPassword) {
    if (ownerPassword.length < 10) { console.error('SEED_OWNER_PASSWORD must be at least 10 characters'); process.exit(1) }
    const exists = (await db.select().from(s.users).where(eq(s.users.email, ownerEmail)))[0]
    if (!exists) {
        await db.insert(s.users).values({ email: ownerEmail, name: process.env.SEED_OWNER_NAME || 'Store Owner', roleId: roleIds.OWNER, passwordHash: await hashPassword(ownerPassword), jobTitle: 'Owner' })
        console.log(`✔ owner account created: ${ownerEmail}`)
    } else console.log(`• owner ${ownerEmail} already exists (password unchanged)`)
} else console.log('! SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD not set — no owner account created')

// ---------- settings ----------
await db.insert(s.settings).values({ key: 'store', value: {} }).onConflictDoNothing()
console.log('✔ store settings (edit in Admin → Settings)')

// ---------- delivery zones ----------
if (!(await db.select().from(s.deliveryZones).limit(1)).length) {
    await db.insert(s.deliveryZones).values([
        { name: 'Kaduna (same city)', states: ['KD'], feeKobo: K(2000), freeThresholdKobo: K(150000), etaMinDays: 0, etaMaxDays: 1, sortOrder: 1 },
        { name: 'Abuja & North Central', states: ['FC', 'NI', 'NA', 'KO', 'KW', 'PL', 'BE'], feeKobo: K(4500), freeThresholdKobo: K(300000), etaMinDays: 1, etaMaxDays: 3, sortOrder: 2 },
        { name: 'Lagos & South West', states: ['LA', 'OG', 'OY', 'OS', 'ON', 'EK'], feeKobo: K(5500), freeThresholdKobo: K(300000), etaMinDays: 2, etaMaxDays: 4, sortOrder: 3 },
        { name: 'North West & North East', states: ['KN', 'KT', 'JI', 'KE', 'SO', 'ZA', 'BA', 'GO', 'AD', 'TA', 'BO', 'YO'], feeKobo: K(5000), freeThresholdKobo: K(300000), etaMinDays: 2, etaMaxDays: 4, sortOrder: 4 },
        { name: 'South East & South South', states: ['AB', 'AN', 'EB', 'EN', 'IM', 'AK', 'BY', 'CR', 'DE', 'ED', 'RI'], feeKobo: K(6000), freeThresholdKobo: K(350000), etaMinDays: 2, etaMaxDays: 5, sortOrder: 5 },
    ])
    console.log('✔ delivery zones (edit fees in Admin → Delivery)')
}

// ---------- categories ----------
const CATS = [
    ['Smartphones', 'Smartphones in Nigeria', 'Shop original iPhones, Samsung, Tecno, Infinix and Xiaomi smartphones in Nigeria with warranty and nationwide delivery.'],
    ['Wireless Earbuds', 'Wireless Earbuds in Nigeria', 'True wireless earbuds and AirPods with noise cancellation at the best prices in Nigeria.'],
    ['Headphones', 'Headphones in Nigeria', 'Over-ear and on-ear wireless headphones for music, gaming and calls.'],
    ['Speakers', 'Bluetooth & Smart Speakers', 'Portable Bluetooth speakers, smart speakers and soundbars.'],
    ['Smart Watches', 'Smart Watches in Nigeria', 'Apple Watch, Garmin and fitness smart watches.'],
    ['Chargers & Power Banks', 'Chargers & Power Banks', 'Fast chargers, cables and high-capacity power banks for your phone.'],
    ['Phone Accessories', 'Phone Accessories in Nigeria', 'Cases, screen protectors, styluses and everyday phone accessories.'],
    ['Gaming', 'Gaming Consoles & Accessories', 'PlayStation consoles, controllers and gaming accessories.'],
    ['Smart Home & TV', 'Smart Home & Home Entertainment', 'Projectors, soundbars, smart home devices and entertainment.'],
]
const catIds = {}
for (const [i, [name, seoTitle, seoDescription]] of CATS.entries()) {
    const row = (await db.insert(s.categories).values({ name, slug: slugify(name), seoTitle, seoDescription, description: seoDescription, sortOrder: i })
        .onConflictDoUpdate({ target: s.categories.slug, set: { name } }).returning())[0]
    catIds[name] = row.id
}
console.log('✔ categories')

const BRANDS = ['Apple', 'Samsung', 'Tecno', 'Infinix', 'Xiaomi', 'Oraimo', 'Garmin', 'Sony', 'Bose', 'ICONIUM Select']
const brandIds = {}
for (const name of BRANDS) {
    const row = (await db.insert(s.brands).values({ name, slug: slugify(name), description: `Genuine ${name} products at ICONIUM.` })
        .onConflictDoUpdate({ target: s.brands.slug, set: { name } }).returning())[0]
    brandIds[name] = row.id
}
console.log('✔ brands')

for (const name of ['Rent', 'Salaries', 'Electricity & Fuel', 'Internet & Data', 'Logistics & Delivery', 'Marketing & Ads', 'Repairs & Maintenance', 'Bank Charges', 'Taxes & Levies', 'Miscellaneous']) {
    await db.insert(s.expenseCategories).values({ name }).onConflictDoNothing()
}
console.log('✔ expense categories')

// ---------- demo catalogue ----------
if (DEMO) {
    const count = (await db.execute(sql`select count(*)::int as n from products`)).rows[0].n
    if (count > 0) { console.log('• products already exist — demo catalogue skipped (use npm run db:seed:catalog to load it into an existing shop)') }
    else {
        await loadDemoCatalogue(db, s, { archiveOthers: true })
        await db.insert(s.coupons).values({ code: 'WELCOME5', description: '5% off your first order (max ₦10,000)', type: 'PERCENT', value: 5, maxDiscountKobo: K(10000), isPublic: true }).onConflictDoNothing()
    }
}

await pool.end()
console.log('Done.')
