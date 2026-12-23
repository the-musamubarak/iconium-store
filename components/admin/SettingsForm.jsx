'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { api } from '@/lib/client/api'
import { toKobo, toNaira } from '@/lib/money'
import { Card, btn, input } from './ui'

export default function SettingsForm({ initial }) {
    const router = useRouter()
    const [s, setS] = useState({ ...initial, heroStartingPrice: String(toNaira(initial.heroStartingPriceKobo)), socials: { instagram: '', facebook: '', x: '', tiktok: '', ...(initial.socials || {}) } })
    const [busy, setBusy] = useState(false)
    const set = (k) => (e) => setS((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
    const F = ({ k, l, help, type = 'text', ...rest }) => (
        <label className="block text-sm">{l}<input type={type} className={`${input} mt-1`} value={s[k] ?? ''} onChange={set(k)} {...rest} />{help && <span className="text-xs text-slate-500">{help}</span>}</label>
    )
    const save = async (e) => {
        e.preventDefault(); setBusy(true)
        try {
            const { heroStartingPrice, ...rest } = s
            await api('admin/settings', { method: 'PUT', body: { ...rest, heroStartingPriceKobo: toKobo(heroStartingPrice || 0), reservationHours: Number(s.reservationHours), receiptExtensionHours: Number(s.receiptExtensionHours), lowStockDefault: Number(s.lowStockDefault), email: s.email || null } })
            toast.success('Settings saved — the store updates right away'); router.refresh()
        } catch (err) { toast.error(err.message) } finally { setBusy(false) }
    }
    return (
        <form onSubmit={save} className="space-y-6">
            <Card title="Bank transfer details (shown at checkout)">
                <div className="grid sm:grid-cols-3 gap-4">
                    {F({ k: 'bankName', l: 'Bank name *', required: true })}{F({ k: 'accountName', l: 'Account name *', required: true })}{F({ k: 'accountNumber', l: 'Account number (10 digits) *', required: true, inputMode: 'numeric', pattern: '\\d{10}', maxLength: 10 })}
                </div>
                <p className="text-xs text-amber-700 mt-3">Changing bank details is recorded in the audit log. Customers see the new account immediately.</p>
            </Card>
            <Card title="WhatsApp & contact">
                <div className="grid sm:grid-cols-2 gap-4">
                    {F({ k: 'whatsappNumber', l: 'WhatsApp Business number *', required: true, help: 'Customers send receipts here, e.g. 08031234567' })}{F({ k: 'phone', l: 'Phone' })}
                    {F({ k: 'email', l: 'Email', type: 'email' })}{F({ k: 'openingHours', l: 'Opening hours' })}
                    <label className="block text-sm sm:col-span-2">Shop address<input className={`${input} mt-1`} value={s.address || ''} onChange={set('address')} /></label>
                </div>
            </Card>
            <Card title="Branding">
                <div className="grid sm:grid-cols-2 gap-4">
                    {F({ k: 'storeName', l: 'Store name *', required: true })}{F({ k: 'tagline', l: 'Tagline' })}{F({ k: 'legalName', l: 'Registered business name' })}
                    {F({ k: 'heroStartingPrice', l: 'Homepage "Starts from" price (₦)', type: 'number' })}
                    <label className="block text-sm sm:col-span-2">Homepage announcement (green badge)<input className={`${input} mt-1`} value={s.announcement || ''} onChange={set('announcement')} maxLength={160} /></label>
                    {['instagram', 'facebook', 'x', 'tiktok'].map((k) => <label key={k} className="block text-sm capitalize">{k} URL<input className={`${input} mt-1`} value={s.socials[k] || ''} onChange={(e) => setS((x) => ({ ...x, socials: { ...x.socials, [k]: e.target.value } }))} placeholder="https://" /></label>)}
                </div>
            </Card>
            <Card title="Checkout & delivery rules">
                <div className="grid sm:grid-cols-2 gap-4">
                    {F({ k: 'reservationHours', l: 'Hold stock for unpaid orders (hours)', type: 'number', min: 1, max: 168, help: 'Unpaid orders are cancelled automatically after this' })}
                    {F({ k: 'receiptExtensionHours', l: 'Extra hold time after a receipt is uploaded (hours)', type: 'number', min: 0, max: 168 })}
                    {F({ k: 'lowStockDefault', l: 'Default low-stock threshold', type: 'number', min: 0 })}
                    {F({ k: 'nationwideDeliveryText', l: 'Delivery message' })}
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!s.pickupEnabled} onChange={set('pickupEnabled')} className="accent-slate-800" /> Allow free store pickup</label>
                    {F({ k: 'pickupAddress', l: 'Pickup instructions' })}
                </div>
            </Card>
            <div className="flex justify-end"><button disabled={busy} className={btn.primary}>{busy ? 'Saving…' : 'Save settings'}</button></div>
        </form>
    )
}
