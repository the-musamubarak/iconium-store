import { getStoreSettings } from '@/lib/server/settings'
import { waLink } from '@/lib/site'
export const metadata = { title: 'Contact us', description: 'Call, WhatsApp, email or visit ICONIUM.', alternates: { canonical: '/contact' } }
export default async function Contact() {
    const s = await getStoreSettings()
    return (<>
        <h1>Contact us</h1>
        <p>We're happy to help with product questions, orders, payments and warranty.</p>
        <ul>
            <li>WhatsApp: <a className="text-green-700 underline" href={waLink(s.whatsappNumber, 'Hello ICONIUM')} target="_blank" rel="noopener noreferrer">{s.whatsappNumber}</a> (fastest)</li>
            <li>Phone: <a className="underline" href={`tel:${s.phone}`}>{s.phone}</a></li>
            <li>Email: <a className="underline" href={`mailto:${s.email}`}>{s.email}</a></li>
            <li>Address: {s.address}</li>
            <li>Opening hours: {s.openingHours}</li>
        </ul>
        <p>Already ordered? <a className="underline" href="/track">Track your order</a> with your order number and phone number.</p>
    </>)
}
