import { getStoreSettings } from '@/lib/server/settings'
import { paystackEnabled } from '@/lib/server/paystack'
export const dynamic = 'force-dynamic'
export const metadata = { title: 'How to pay', description: 'Pay for your ICONIUM order online with Paystack or by bank transfer.', alternates: { canonical: '/how-to-pay' } }
export default async function HowToPay() {
    const s = await getStoreSettings()
    return (<>
        <h1>How to pay</h1>
        {paystackEnabled() && (<>
            <h2>Option 1: Pay online (Paystack)</h2>
            <p>Choose <b>Pay now</b> at checkout to pay by card, bank transfer or USSD on Paystack's secure page. Your payment is confirmed instantly — no receipt needed. We never see or store your card details.</p>
            <h2>Option 2: Bank transfer</h2>
        </>)}
        <p>You can also pay by <b>bank transfer</b> to our account.</p>
        <ol>
            <li>Add items to your cart and place your order. You'll get an order number like <b>ICN-2026-000123</b>.</li>
            <li>Transfer the exact total to our account, using your order number as the narration/reference:<br /><b>{s.bankName} — {s.accountName} — {s.accountNumber}</b></li>
            <li>Upload your transfer receipt on your order page, or send it to us on WhatsApp ({s.whatsappNumber}).</li>
            <li>We check the payment in our bank account and confirm your order — usually within business hours on the same day.</li>
        </ol>
        <h2>Important</h2>
        <ul>
            <li>We reserve your items for {s.reservationHours} hours after you order. Unpaid orders are cancelled automatically after that.</li>
            <li>Only pay into the account shown on our website and your order page. We will never ask you to pay into a personal account over the phone.</li>
            <li>Your order is only confirmed once the money reflects in our account.</li>
        </ul>
    </>)
}
