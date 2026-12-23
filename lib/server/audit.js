import 'server-only'
import { db, schema } from './db'

/** Append an audit entry. Pass `tx` to write inside an existing transaction. */
export async function audit({ actor, action, entityType, entityId, data, ip }, tx = db) {
    await tx.insert(schema.auditLogs).values({
        actorId: actor?.id || null, actorName: actor?.name || (actor ? null : 'system'),
        action, entityType, entityId: entityId ? String(entityId) : null, data: data ?? null, ip: ip || null,
    })
}
