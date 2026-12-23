import { NextResponse } from 'next/server'
import { validWebhookSignature } from '@/lib/server/paystack'
import { settlePaystackPayment } from '@/lib/server/services/orders'

export const dynamic = 'force-dynamic'

/**
 * POST /api/v1/webhooks/paystack — set this URL in Paystack Dashboard → Settings → API Keys & Webhooks.
 * Confirms payments even if the customer closes the browser before returning to the site.
 */
export async function POST(req) {
    const raw = await req.text()
    if (!validWebhookSignature(raw, req.headers.get('x-paystack-signature'))) return NextResponse.json({ ok: false }, { status: 401 })
    let event
    try { event = JSON.parse(raw) } catch { return NextResponse.json({ ok: false }, { status: 400 }) }
    if (event?.event === 'charge.success' && event.data?.reference) {
        try { await settlePaystackPayment(event.data.reference, { source: 'webhook' }) }
        catch (e) { console.error('[paystack webhook]', e?.message); return NextResponse.json({ ok: false }, { status: 500 }) } // Paystack retries on non-200
    }
    return NextResponse.json({ ok: true })
}
