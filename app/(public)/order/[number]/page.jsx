import Link from 'next/link'
import OrderView from '@/components/OrderView'
import { getOrderByToken } from '@/lib/server/services/orders'
import { getStoreSettings } from '@/lib/server/settings'
import { paystackEnabled, paystackTestMode } from '@/lib/server/paystack'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Your order', robots: { index: false, follow: false } }

export default async function OrderPage({ params, searchParams }) {
    const [{ number }, sp] = await Promise.all([params, searchParams])
    const [order, s] = await Promise.all([getOrderByToken(number, sp.t), getStoreSettings()])
    if (!order) return (
        <div className="min-h-[60vh] grid place-items-center px-6 text-center">
            <div>
                <h1 className="text-2xl font-semibold text-slate-700">We couldn't open that order</h1>
                <p className="text-slate-500 mt-2">The link may be incomplete. Use your order number and phone number to find it.</p>
                <Link href="/track" className="inline-block mt-5 bg-slate-800 text-white px-8 py-3 rounded-full">Track my order</Link>
            </div>
        </div>
    )
    return <OrderView order={order} token={sp.t} isNew={sp.new === '1'}
        paystack={paystackEnabled() ? { test: paystackTestMode() } : null} paystackReturnRef={sp.reference || sp.trxref || null}
        bank={{ bankName: s.bankName, accountName: s.accountName, accountNumber: s.accountNumber }} whatsappNumber={s.whatsappNumber} />
}
