'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { api } from '@/lib/client/api'
import { Card, btn, input } from './ui'
import { parseUnits } from './StockActions'

export default function ReceivePO({ poId, items }) {
    const router = useRouter()
    const [vals, setVals] = useState(Object.fromEntries(items.map((i) => [i.id, ''])))
    const [busy, setBusy] = useState(false)
    const submit = async (e) => {
        e.preventDefault(); setBusy(true)
        try {
            const body = { items: items.map((i) => (i.tracking === 'SERIALIZED' ? { itemId: i.id, units: parseUnits(vals[i.id] || '') } : { itemId: i.id, quantity: Number(vals[i.id] || 0) })).filter((x) => x.quantity || x.units?.length) }
            const r = await api(`admin/purchase-orders/${poId}/receive`, { method: 'POST', body })
            toast.success(`${r.received} unit(s) received into stock`); router.refresh()
        } catch (err) { toast.error(err.message) } finally { setBusy(false) }
    }
    if (!items.length) return null
    return (
        <Card title="Receive delivery">
            <form onSubmit={submit} className="space-y-4">
                {items.map((i) => {
                    const outstanding = i.quantity_ordered - i.quantity_received
                    return (
                        <div key={i.id} className="grid md:grid-cols-[1fr_2fr] gap-3 items-start border-b border-slate-100 pb-4">
                            <div className="text-sm">{i.product_name}<p className="text-xs text-slate-500">{i.variant_name} · {outstanding} outstanding</p></div>
                            {i.tracking === 'SERIALIZED' ? (
                                <div><textarea rows={Math.min(outstanding, 6)} className={`${input} font-mono`} value={vals[i.id]} onChange={(e) => setVals({ ...vals, [i.id]: e.target.value })} placeholder="Scan IMEIs, one per line" /><p className="text-xs text-slate-500 mt-1">{parseUnits(vals[i.id] || '').length} scanned</p></div>
                            ) : <input type="number" min={0} max={outstanding} className={`${input} w-32`} value={vals[i.id]} onChange={(e) => setVals({ ...vals, [i.id]: e.target.value })} placeholder={`0–${outstanding}`} />}
                        </div>
                    )
                })}
                <button disabled={busy} className={btn.green}>{busy ? 'Receiving…' : 'Receive into stock'}</button>
            </form>
        </Card>
    )
}
