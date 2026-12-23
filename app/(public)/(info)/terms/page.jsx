import { getStoreSettings } from '@/lib/server/settings'
export const metadata = { title: 'Terms of sale', alternates: { canonical: '/terms' } }
export default async function Terms() {
    const s = await getStoreSettings()
    return (<>
        <h1>Terms of sale</h1>
        <ul>
            <li>Prices are in Nigerian Naira (₦) and include applicable taxes unless stated otherwise.</li>
            <li>An order is confirmed only after full payment reflects in our account ({s.bankName}, {s.accountName}).</li>
            <li>Items are reserved for {s.reservationHours} hours after ordering. Unpaid orders may be cancelled automatically.</li>
            <li>If an item becomes unavailable after you pay, we will offer an alternative or a full refund.</li>
            <li>Warranty terms are shown on each product page. Warranty doesn't cover physical or liquid damage, or unauthorised repairs.</li>
            <li>Delivery times are estimates and start after payment confirmation.</li>
            <li>Returns are handled according to our <a className="underline" href="/delivery-returns">delivery &amp; returns policy</a>.</li>
        </ul>
    </>)
}
