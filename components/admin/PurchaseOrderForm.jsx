'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Trash2 } from 'lucide-react'
import { api } from '@/lib/client/api'
import { naira, toKobo, toNaira } from '@/lib/money'
import { Card, btn, input } from './ui'

export default function PurchaseOrderForm({ suppliers, initial = {}, poId }) {
    const router = useRouter()
    const [f, setF] = useState({ supplierId: initial.supplierId || '', expectedAt: initial.expectedAt || '', shipping: initial.shippingKobo ? String(toNaira(initial.shippingKobo)) : '', other: initial.otherCostsKobo ? String(toNaira(initial.otherCostsKobo)) : '', notes: initial.notes || '' })
    const [items, setItems] = useState(initial.items || [])
    const [q, setQ] = useState(''), [results, setResults] = useState([]), [busy, setBusy] = useState(false)
    useEffect(() => { const t = setTimeout(() => { if (q.length >= 2) api(`admin/variants/search?q=${encodeURIComponent(q)}`).then(setResults).catch(() => {}); else setResults([]) }, 250); return () => clearTimeout(t) }, [q])
    const add = (v) => { if (!items.find((i) => i.variantId === v.id)) setItems([...items, { variantId: v.id, name: `${v.product_name} — ${v.variant_name}`, sku: v.sku, quantity: 1, unitCost: v.cost_kobo ? String(toNaira(v.cost_kobo)) : '' }]); setQ(''); setResults([]) }
    const subtotal = items.reduce((s, i) => s + toKobo(i.unitCost || 0) * Number(i.quantity || 0), 0)
    const total = subtotal + toKobo(f.shipping || 0) + toKobo(f.other || 0)
    const save = async (e) => {
        e.preventDefault(); setBusy(true)
        try {
            const body = { supplierId: f.supplierId, expectedAt: f.expectedAt || null, shippingKobo: toKobo(f.shipping || 0), otherCostsKobo: toKobo(f.other || 0), notes: f.notes || null, items: items.map((i) => ({ variantId: i.variantId, quantity: Number(i.quantity), unitCostKobo: toKobo(i.unitCost) })) }
            const r = await api(poId ? `admin/purchase-orders/${poId}` : 'admin/purchase-orders', { method: poId ? 'PUT' : 'POST', body })
            toast.success('Purchase order saved'); router.push(`/admin/purchase-orders/${r.id}`); router.refresh()
        } catch (err) { toast.error(err.message) } finally { setBusy(false) }
    }
    return (
        <form onSubmit={save} className="grid xl:grid-cols-[1fr_320px] gap-6 items-start">
            <Card title="Items">
                <div className="relative mb-4">
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search product or SKU to add…" className={input} />
                    {results.length > 0 && <div className="absolute z-10 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-72 overflow-auto">{results.map((v) => <button type="button" key={v.id} onClick={() => add(v)} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50">{v.product_name} — {v.variant_name} <span className="text-xs font-mono text-slate-500">{v.sku}</span></button>)}</div>}
                </div>
                {items.length ? (
                    <table className="w-full text-sm"><thead className="text-xs text-slate-500 text-left"><tr><th className="py-2">Item</th><th className="w-24">Qty</th><th className="w-36">Unit cost (₦)</th><th className="w-32 text-right">Line total</th><th /></tr></thead>
                        <tbody>{items.map((i, idx) => (
                            <tr key={i.variantId} className="border-t border-slate-100">
                                <td className="py-2">{i.name}<span className="block text-xs font-mono text-slate-500">{i.sku}</span></td>
                                <td><input type="number" min={1} className={input} value={i.quantity} onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, quantity: e.target.value } : x)))} required /></td>
                                <td><input type="number" min={0} step="0.01" className={input} value={i.unitCost} onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, unitCost: e.target.value } : x)))} required /></td>
                                <td className="text-right">{naira(toKobo(i.unitCost || 0) * Number(i.quantity || 0))}</td>
                                <td className="text-right"><button type="button" onClick={() => setItems(items.filter((_, j) => j !== idx))} className="p-2 text-red-500" aria-label="Remove"><Trash2 size={15} /></button></td>
                            </tr>
                        ))}</tbody></table>
                ) : <p className="text-sm text-slate-400">Search above to add items.</p>}
            </Card>
            <Card title="Order details">
                <div className="space-y-3 text-sm">
                    <label className="block">Supplier *<select className={`${input} mt-1`} value={f.supplierId} onChange={(e) => setF({ ...f, supplierId: e.target.value })} required><option value="">Select…</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
                    <label className="block">Expected delivery<input type="date" className={`${input} mt-1`} value={f.expectedAt} onChange={(e) => setF({ ...f, expectedAt: e.target.value })} /></label>
                    <label className="block">Shipping / logistics (₦)<input type="number" step="0.01" min={0} className={`${input} mt-1`} value={f.shipping} onChange={(e) => setF({ ...f, shipping: e.target.value })} /></label>
                    <label className="block">Other costs (₦)<input type="number" step="0.01" min={0} className={`${input} mt-1`} value={f.other} onChange={(e) => setF({ ...f, other: e.target.value })} /></label>
                    <label className="block">Notes<textarea className={`${input} mt-1`} rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
                    <div className="border-t border-slate-100 pt-3 space-y-1"><div className="flex justify-between"><span>Items</span><span>{naira(subtotal)}</span></div><div className="flex justify-between font-semibold"><span>Total</span><span>{naira(total)}</span></div></div>
                    <button disabled={busy || !items.length} className={`${btn.primary} w-full`}>{busy ? 'Saving…' : 'Save as draft'}</button>
                </div>
            </Card>
        </form>
    )
}
