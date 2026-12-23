import { route } from '@/lib/server/route'
import { destroySession } from '@/lib/server/auth'
export const POST = route({}, async () => { await destroySession(); return { ok: true } })
