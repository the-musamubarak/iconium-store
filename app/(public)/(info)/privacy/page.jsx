import { getStoreSettings } from '@/lib/server/settings'
export const metadata = { title: 'Privacy policy', alternates: { canonical: '/privacy' } }
export default async function Privacy() {
    const s = await getStoreSettings()
    return (<>
        <h1>Privacy policy</h1>
        <p>This policy explains how {s.legalName || s.storeName} collects and uses your personal data, in line with the Nigeria Data Protection Act 2023.</p>
        <h2>What we collect</h2>
        <ul><li>Your name, phone number, optional email and delivery address when you order.</li><li>Payment receipts you upload, to confirm your payment.</li><li>The IMEI/serial numbers of devices you buy, for warranty and security.</li></ul>
        <h2>How we use it</h2>
        <ul><li>To process, deliver and support your orders.</li><li>To contact you about your order (phone, WhatsApp or email).</li><li>To keep accurate business and tax records.</li></ul>
        <p>We don't sell your data. We share it only with delivery partners who need it to deliver your order.</p>
        <h2>Your rights</h2>
        <p>You can ask to see, correct or delete your personal data by contacting {s.email}. We keep order records as long as required by law.</p>
        <h2>Cookies</h2>
        <p>We use your browser's local storage to remember your cart and wishlist. If analytics is enabled we use privacy-respecting measurement to improve the site.</p>
    </>)
}
