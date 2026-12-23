import { getStoreSettings } from '@/lib/server/settings'
export const metadata = { title: 'About ICONIUM', description: 'ICONIUM is a DeGreat Communication company selling original smartphones, gadgets and accessories across Nigeria.', alternates: { canonical: '/about' } }
export default async function About() {
    const s = await getStoreSettings()
    return (<>
        <h1>About {s.storeName}</h1>
        <p>{s.storeName} — {s.tagline} — sells original smartphones, gadgets and accessories at prices you can trust. We started with a simple idea: buying a phone in Nigeria should feel safe. You should know exactly what you're getting, what it costs and who stands behind it.</p>
        <h2>What makes us different</h2>
        <ul>
            <li><b>Genuine products.</b> Every phone is checked, and its IMEI is recorded against your order for warranty and security.</li>
            <li><b>Clear pricing.</b> The price you see is the price you pay. Delivery fees are shown before you order.</li>
            <li><b>Real people.</b> Talk to us on WhatsApp before and after you buy.</li>
            <li><b>{s.nationwideDeliveryText}.</b></li>
        </ul>
        <h2>Visit us</h2>
        <p>{s.address}<br />{s.openingHours}</p>
    </>)
}
