import { getPublicZones } from '@/lib/server/services/admin'
import { naira } from '@/lib/money'
import { stateName } from '@/lib/ng'
export const metadata = { title: 'Delivery & returns', description: 'Delivery fees, timelines and our returns policy.', alternates: { canonical: '/delivery-returns' } }
export default async function DeliveryReturns() {
    const zones = await getPublicZones()
    return (<>
        <h1>Delivery &amp; returns</h1>
        <h2>Delivery fees and times</h2>
        <p>Delivery starts after your payment is confirmed. Times are working days.</p>
        <ul>{zones.map((z) => <li key={z.id}><b>{z.name}</b>: {Number(z.feeKobo) ? naira(z.feeKobo) : 'Free'}, {z.etaMinDays}–{z.etaMaxDays} days{z.freeThresholdKobo ? ` (free on orders over ${naira(z.freeThresholdKobo)})` : ''}. <span className="text-slate-400">{(z.states || []).map(stateName).join(', ')}</span></li>)}</ul>
        <p>You can also pick up for free at our shop.</p>
        <h2>Returns and replacements</h2>
        <ul>
            <li>If an item arrives faulty or not as described, contact us within 7 days of delivery for a replacement or refund.</li>
            <li>Items must be returned complete, with original packaging and accessories. Phones are verified by IMEI.</li>
            <li>Change-of-mind returns are accepted within 3 days for sealed, unused items.</li>
            <li>Warranty claims follow the warranty period stated on the product page.</li>
        </ul>
        <p>Refunds are paid back by bank transfer once the returned item has been inspected.</p>
    </>)
}
