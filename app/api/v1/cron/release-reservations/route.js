import { NextResponse } from 'next/server'
import { releaseExpiredReservations } from '@/lib/server/services/orders'

/** Called by Vercel Cron (see vercel.json) or any external cron with header Authorization: Bearer <CRON_SECRET>. */
export async function GET(req) {
    const secret = process.env.CRON_SECRET
    if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ success: false }, { status: 401 })
    const r = await releaseExpiredReservations()
    return NextResponse.json({ success: true, data: r })
}
