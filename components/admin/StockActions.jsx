'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { api } from '@/lib/client/api'
import { naira, toKobo, toNaira } from '@/lib/money'
import { isValidImei } from '@/lib/ng'
import { Modal } from './client'
import { btn, input } from './ui'

/** Parse pasted/scanned IMEIs: one unit per line, optional second IMEI after a comma/space. */
export function parseUnits(text) {
    return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
        const parts = l.split(/[\s,;|]+/).filter(Boolean)
        if (parts.length === 1 && !/^\d{15}$/.test(parts[0])) return { serialNumber: parts[0] }
        return { imei1: parts[0], imei2: parts[1] && /^\d{15}$/.test(parts[1]) ? parts[1] : null, serialNumber: parts[1] && !/^\d{15}$/.test(parts[1]) ? parts[1] : null }
    })
}

export function StockActions({ variant: v, canReceive, canAdjust, showCost }) {
    const router = useRouter()
    const [mode, setMode] = useState(null)
    const [busy, setBusy] = useState(false)
    const [r, setR] = useState({ quantity: '', unitCost: showCost ? String(toNaira(v.cost_kobo)) : '', imeis: '', type: 'RECEIPT', reason: '' })
    const [a, setA] = useState({ delta: '', reason: '', toDamaged: false })
    const units = v.tracking === 'SERIALIZED' ? parseUnits(r.imeis) : []
    const invalid = units.filter((u) => (u.imei1 && !isValidImei(u.imei1)) || (u.imei2 && !isValidImei(u.imei2)))

    const receive = async (e) => {
        e.preventDefault()
        if (v.tracking === 'SERIALIZED' && invalid.length) return toast.error(`Invalid IMEI: ${invalid[0].imei1}`)
        setBusy(true)
        try {
            await api('admin/inventory/receive', { method: 'POST', body: { variantId: v.id, quantity: v.tracking === 'SERIALIZED' ? 0 : Number(r.quantity), unitCostKobo: toKobo(r.unitCost || 0), units, type: r.type, reason: r.reason || null } })
            toast.success('Stock received'); setMode(null); setR({ ...r, quantity: '', imeis: '', reason: '' }); router.refresh()
        } catch (err) { toast.error(err.message) } finally { setBusy(false) }
    }
    const adjust = async (e) => {
        e.preventDefault(); setBusy(true)
        try { await api('admin/inventory/adjust', { method: 'POST', body: { variantId: v.id, delta: a.toDamaged ? -Math.abs(Number(a.delta)) : Number(a.delta), reason: a.reason, toDamaged: a.toDamaged } }); toast.success('Stock adjusted'); setMode(null); router.refresh() }
        catch (err) { toast.error(err.message) } finally { setBusy(false) }
    }
    return (
        <div className="flex justify-end gap-2">
            {canReceive && <button onClick={() => setMode('receive')} className="text-xs text-green-700 font-medium whitespace-nowrap">+ Receive</button>}
            {canAdjust && v.tracking === 'QUANTITY' && <button onClick={() => setMode('adjust')} className="text-xs text-blue-700 whitespace-nowrap">Adjust</button>}
            <Modal open={mode === 'receive'} onClose={() => setMode(null)} title={`Receive stock — ${v.product_name} (${v.sku})`}>
                <form onSubmit={receive} className="space-y-4 text-sm">
                    <div className="grid grid-cols-2 gap-3">
                        <label>Type<select className={`${input} mt-1`} value={r.type} onChange={(e) => setR({ ...r, type: e.target.value })}><option value="RECEIPT">New stock received</option><option value="OPENING">Opening stock</option></select></label>
                        <label>Unit cost (₦){!showCost && <span className="text-xs text-slate-400"> (hidden)</span>}<input type={showCost ? 'number' : 'password'} step="0.01" min="0" className={`${input} mt-1`} value={r.unitCost} onChange={(e) => setR({ ...r, unitCost: e.target.value })} required /></label>
                    </div>
                    {v.tracking === 'SERIALIZED' ? (
                        <label className="block">IMEIs — one phone per line (scan with a barcode scanner, or type). Add IMEI 2 after a comma.
                            <textarea rows={7} className={`${input} mt-1 font-mono`} value={r.imeis} onChange={(e) => setR({ ...r, imeis: e.target.value })} placeholder={'356938035643809\n490154203237518, 490154203237526'} required />
                            <span className="text-xs text-slate-500">{units.length} unit(s){invalid.length ? <b className="text-red-600"> · {invalid.length} invalid IMEI(s)</b> : ''}</span>
                        </label>
                    ) : <label className="block">Quantity received<input type="number" min="1" className={`${input} mt-1`} value={r.quantity} onChange={(e) => setR({ ...r, quantity: e.target.value })} required /></label>}
                    <input className={input} value={r.reason} onChange={(e) => setR({ ...r, reason: e.target.value })} placeholder="Note (supplier, invoice no.)" />
                    <p className="text-xs text-slate-500">To receive against a purchase order and track supplier balances, use Purchase orders instead.{showCost && ` Current average cost: ${naira(v.cost_kobo)}.`}</p>
                    <button disabled={busy} className={btn.green}>{busy ? 'Saving…' : 'Receive stock'}</button>
                </form>
            </Modal>
            <Modal open={mode === 'adjust'} onClose={() => setMode(null)} title={`Adjust stock — ${v.sku}`}>
                <form onSubmit={adjust} className="space-y-4 text-sm">
                    <p className="text-slate-600">On hand: <b>{v.on_hand}</b> · reserved: <b>{v.reserved}</b></p>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={a.toDamaged} onChange={(e) => setA({ ...a, toDamaged: e.target.checked })} /> Mark units as damaged (removes from sellable stock)</label>
                    <label className="block">{a.toDamaged ? 'Number of damaged units' : 'Change (+ to add, − to remove)'}<input type="number" className={`${input} mt-1`} value={a.delta} onChange={(e) => setA({ ...a, delta: e.target.value })} required placeholder={a.toDamaged ? '1' : '-2'} /></label>
                    <input className={input} value={a.reason} onChange={(e) => setA({ ...a, reason: e.target.value })} placeholder="Reason (required), e.g. stock count correction" required />
                    <button disabled={busy} className={btn.primary}>Save adjustment</button>
                </form>
            </Modal>
        </div>
    )
}
