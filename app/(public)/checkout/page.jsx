import CheckoutView from '@/components/CheckoutView'
import { getStoreSettings } from '@/lib/server/settings'
import { paystackEnabled, paystackTestMode } from '@/lib/server/paystack'
export const metadata = { title: 'Checkout', robots: { index: false } }
export const dynamic = 'force-dynamic'
export default async function CheckoutPage() {
    const s = await getStoreSettings()
    return <CheckoutView pickupEnabled={s.pickupEnabled} pickupAddress={s.pickupAddress} storeAddress={s.address} reservationHours={s.reservationHours}
        paystack={paystackEnabled() ? { test: paystackTestMode() } : null} />
}
