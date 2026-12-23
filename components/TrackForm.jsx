'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { api } from '@/lib/client/api'

export default function TrackForm() {
    const router = useRouter()
    const [number, setNumber] = useState(''), [phone, setPhone] = useState(''), [busy, setBusy] = useState(false)
    const submit = async (e) => {
        e.preventDefault(); setBusy(true)
        try { const r = await api('orders/track', { method: 'POST', body: { number: number.trim().toUpperCase(), phone } }); router.push(`/order/${r.number}?t=${r.accessToken}`) }
        catch (err) { toast.error(err.message) } finally { setBusy(false) }
    }
    return (
        <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm">Order number<input required value={number} onChange={(e) => setNumber(e.target.value)} placeholder="ICN-2026-000123" className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2.5 uppercase" /></label>
            <label className="block text-sm">Phone number<input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08012345678" inputMode="tel" className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2.5" /></label>
            <button disabled={busy} className="w-full bg-slate-800 text-white py-3 rounded-full disabled:opacity-60">{busy ? 'Searching…' : 'Find my order'}</button>
        </form>
    )
}
