import 'server-only'
import { headers } from 'next/headers'
import { requireUser } from './auth'
import { ok, toErrorResponse, AppError } from './errors'

/**
 * Wrap a route handler with consistent auth, CSRF origin check, validation and error handling.
 *   export const POST = route({ permission: 'products.create', body: schema }, async ({ body, user, params, req, query }) => data)
 */
export function route(opts, fn) {
    const { permission, body: bodySchema, query: querySchema, auth = !!permission, allowPasswordChange = false } = opts || {}
    return async (req, ctx) => {
        try {
            if (req.method !== 'GET' && req.method !== 'HEAD') await assertSameOrigin()
            const user = auth ? await requireUser(permission, { allowPasswordChange }) : null
            const params = ctx?.params ? await ctx.params : {}
            const query = Object.fromEntries(new URL(req.url).searchParams)
            let body
            if (bodySchema) {
                let raw
                try { raw = await req.json() } catch { throw new AppError('BAD_JSON', 'Request body must be valid JSON', 400) }
                body = bodySchema.parse(raw)
            }
            const parsedQuery = querySchema ? querySchema.parse(query) : query
            const result = await fn({ req, user, params, body, query: parsedQuery })
            if (result instanceof Response) return result
            return ok(result ?? null)
        } catch (err) {
            return toErrorResponse(err)
        }
    }
}

/** CSRF defence: state-changing requests must come from our own origin. */
export async function assertSameOrigin() {
    const h = await headers()
    const origin = h.get('origin')
    if (!origin) return // non-browser clients (curl, server-to-server) don't send Origin; cookies are SameSite=Lax
    const host = h.get('x-forwarded-host') || h.get('host')
    try {
        if (new URL(origin).host !== host) throw new AppError('BAD_ORIGIN', 'Cross-site request blocked', 403)
    } catch (e) {
        if (e instanceof AppError) throw e
        throw new AppError('BAD_ORIGIN', 'Cross-site request blocked', 403)
    }
}
