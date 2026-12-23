import 'server-only'
import { sql } from 'drizzle-orm'

/** Gap-free yearly sequence, e.g. nextNumber(tx, 'ORD', 'ICN') -> ICN-2026-000123. Must run inside a transaction. */
export async function nextNumber(tx, key, prefix) {
    const year = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Africa/Lagos' }).format(new Date()))
    const res = await tx.execute(sql`
        insert into counters (key, year, value) values (${key}, ${year}, 1)
        on conflict (key, year) do update set value = counters.value + 1
        returning value`)
    return `${prefix}-${year}-${String(res.rows[0].value).padStart(6, '0')}`
}
