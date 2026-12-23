import 'server-only'
import crypto from 'node:crypto'
import { AppError } from './errors'

/**
 * Minimal Paystack client (https://paystack.com/docs/api/).
 * Configure with PAYSTACK_SECRET_KEY (sk_test_... for testing, sk_live_... when you go live).
 * PAYSTACK_API_BASE exists only so tests can point at a local mock; leave it unset.
 */
const base = () => (process.env.PAYSTACK_API_BASE || 'https://api.paystack.co').replace(/\/$/, '')
const secret = () => process.env.PAYSTACK_SECRET_KEY || ''

export const paystackEnabled = () => /^sk_(test|live)_/.test(secret())
export const paystackTestMode = () => secret().startsWith('sk_test_')

async function call(path, { method = 'GET', body } = {}) {
    if (!paystackEnabled()) throw new AppError('PAYSTACK_OFF', 'Online card payment is not available right now. Please pay by bank transfer.', 503)
    let res, json
    try {
        res = await fetch(base() + path, {
            method, cache: 'no-store', signal: AbortSignal.timeout(20_000),
            headers: { Authorization: `Bearer ${secret()}`, 'Content-Type': 'application/json' },
            body: body ? JSON.stringify(body) : undefined,
        })
        json = await res.json().catch(() => null)
    } catch (e) {
        console.error('[paystack] network error', e?.message)
        throw new AppError('PAYSTACK_UNREACHABLE', 'We could not reach Paystack. Please try again in a moment.', 502)
    }
    if (!res.ok || !json?.status) {
        console.error('[paystack] API error', res.status, json?.message)
        throw new AppError('PAYSTACK_ERROR', json?.message || 'Paystack could not process this request', 502)
    }
    return json.data
}

/** Start a payment. Returns { authorization_url, access_code, reference }. Amount is in kobo. */
export function initializeTransaction({ email, amountKobo, reference, callbackUrl, metadata }) {
    return call('/transaction/initialize', {
        method: 'POST',
        body: { email, amount: amountKobo, currency: 'NGN', reference, callback_url: callbackUrl, metadata },
    })
}

/** Ask Paystack for the real outcome of a payment. Never trust the browser redirect alone. */
export function verifyTransaction(reference) {
    return call(`/transaction/verify/${encodeURIComponent(reference)}`)
}

/** Webhooks are signed with HMAC-SHA512 of the raw body using the secret key. */
export function validWebhookSignature(rawBody, signature) {
    if (!paystackEnabled() || !signature) return false
    const expected = crypto.createHmac('sha512', secret()).update(rawBody).digest('hex')
    const a = Buffer.from(expected), b = Buffer.from(String(signature))
    return a.length === b.length && crypto.timingSafeEqual(a, b)
}
