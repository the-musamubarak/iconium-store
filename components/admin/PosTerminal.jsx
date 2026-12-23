'use client'
import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { Search, Trash2, CheckCircle2 } from 'lucide-react'
import { api } from '@/lib/client/api'
import { naira, toKobo } from '@/lib/money'
import { Card, btn, input, label } from './ui'

export default function PosTerminal({ canOverride }) {
    const [q, setQ] = useState('')
    const [results, setResults] = useState([])
    const [lines, setLines] = useState([])
    const [serialPool, setSerialPool] = useState({})
    const [c, setC] = useState({ customerName: '', customerPhone: '', customerEmail: '', paymentMethod: 'CASH', reference: '', discount: '', note: '', channel: 'IN_STORE' })
    const [busy, setBusy] = useState(false)
    const [done, setDone] = useState(null)

    useEffect(() => {
        const t = setTimeout(() => { if (q.trim().length >= 2) api(`admin/variants/search?q=${encodeURIComponent(q)}`).then(setResults).catch(() => {}); else setResults([]) }, 250)
        return () => clearTimeout(t)
    }, [q])
    const loadSerials = async (variantId) => {
        if (serialPool[variantId]) return
        const rows = await api(`admin/serials/available?variantIds=${variantId}`).catch(() => [])
        setSerialPool((p) => ({ ...p, [variantId]: rows }))
    }
    const add = (v) => {
        if (v.available <= 0) return toast.error('Out of stock')
        setLines((ls) => {
            const ex = ls.find((l) => l.variantId === v.id)
            if (ex) return ls.map((l) => (l.variantId === v.id ? { ...l, quantity: Math.min(l.quantity + 1, v.available), serials: [...l.serials, ''].slice(0, Math.min(l.quantity + 1, v.available)) } : l))
            return [...ls, { variantId: v.id, name: v.product_name, variantName: v.variant_name, sku: v.sku, image: v.image, tracking: v.tracking, available: v.available, priceKobo: Number(v.price_kobo), unitPrice: '', quantity: 1, serials: [''] }]
        })
        if (v.tracking === 'SERIALIZED') loadSerials(v.id)
        setQ(''); setResults([])
    }
    const update = (id, patch) => setLines((ls) => ls.map((l) => (l.variantId === id ? { ...l, ...patch } : l)))
    const unit = (l) => (l.unitPrice !== '' ? toKobo(l.unitPrice) : l.priceKobo)
    const subtotal = lines.reduce((s, l) => s + unit(l) * l.quantity, 0)
    const discount = c.discount ? Math.min(toKobo(c.discount), subtotal) : 0
    const total = subtotal - discount

    const submit = async (e) => {
        e.preventDefault()
        if (!lines.length) return toast.error('Add at least one item')
        setBusy(true)
        try {
            const r = await api('admin/pos', { method: 'POST', body: {
                items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity, unitPriceKobo: l.unitPrice !== '' ? toKobo(l.unitPrice) : null, serials: l.tracking === 'SERIALIZED' ? l.serials : [] })),
                customerName: c.customerName || null, customerPhone: c.customerPhone || null, customerEmail: c.customerEmail || null,
                paymentMethod: c.paymentMethod, reference: c.reference || null, discountKobo: discount, amountPaidKobo: total, note: c.note || null, channel: c.channel,
            } })
            setDone(r); setLines([]); setSerialPool({}); setC({ ...c, customerName: '', customerPhone: '', customerEmail: '', reference: '', discount: '', note: '' })
            toast.success(`Sale ${r.number} recorded`)
        } catch (err) { toast.error(err.message) } finally { setBusy(false) }
    }

    return (
        <form onSubmit={submit} className="grid xl:grid-cols-[1fr_380px] gap-6 items-start">
            <div className="space-y-4">
                {done && (
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-green-50 border border-green-200 rounded-xl p-4">
                        <p className="flex items-center gap-2 text-green-800"><CheckCircle2 /> Sale <b>{done.number}</b> recorded — {naira(done.totalKobo)}</p>
                        <div className="flex gap-2"><Link href={`/admin/print/invoice/${done.id}`} target="_blank" className={btn.ghost}>Print receipt</Link><Link href={`/admin/orders/${done.id}`} className={btn.ghost}>View order</Link></div>
                    </div>
                )}
                <Card>
                    <div className="relative">
                        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search product name or SKU…" className={`${input} pl-10 py-3`} autoFocus />
                        {results.length > 0 && (
                            <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-80 overflow-auto">
                                {results.map((v) => (
                                    <button type="button" key={v.id} onClick={() => add(v)} className="w-full flex items-center gap-3 px-3 py-2 hover:bg-slate-50 text-left text-sm disabled:opacity-40" disabled={v.available <= 0}>
                                        <div className="relative size-10 bg-slate-100 rounded shrink-0">{v.image && <Image src={v.image} alt="" fill sizes="40px" className="object-contain p-1" />}</div>
                                        <div className="flex-1 min-w-0"><p className="truncate">{v.product_name}</p><p className="text-xs text-slate-500">{v.variant_name} · <span className="font-mono">{v.sku}</span></p></div>
                                        <div className="text-right"><p className="font-medium">{naira(v.price_kobo)}</p><p className="text-xs text-slate-500">{v.available} in stock</p></div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </Card>
                <Card title={`Sale items (${lines.length})`} pad={false}>
                    {!lines.length ? <p className="p-8 text-center text-sm text-slate-400">Search above to add products.</p> : (
                        <div className="divide-y divide-slate-100">
                            {lines.map((l) => (
                                <div key={l.variantId} className="p-4 space-y-3">
                                    <div className="flex items-start gap-3">
                                        <div className="relative size-12 bg-slate-100 rounded shrink-0">{l.image && <Image src={l.image} alt="" fill sizes="48px" className="object-contain p-1" />}</div>
                                        <div className="flex-1 min-w-0"><p className="font-medium text-sm">{l.name}</p><p className="text-xs text-slate-500">{l.variantName} · {l.sku} · {l.available} available</p></div>
                                        <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.variantId !== l.variantId))} className="text-red-500 p-1" aria-label="Remove"><Trash2 size={16} /></button>
                                    </div>
                                    <div className="flex flex-wrap gap-3 items-end">
                                        <label className="text-xs text-slate-600">Qty<input type="number" min={1} max={l.available} value={l.quantity} onChange={(e) => { const n = Math.max(1, Math.min(Number(e.target.value) || 1, l.available)); update(l.variantId, { quantity: n, serials: Array.from({ length: n }, (_, i) => l.serials[i] || '') }) }} className={`${input} w-20 mt-1`} /></label>
                                        <label className="text-xs text-slate-600">Unit price (₦)<input type="number" step="0.01" disabled={!canOverride} placeholder={String(l.priceKobo / 100)} value={l.unitPrice} onChange={(e) => update(l.variantId, { unitPrice: e.target.value })} className={`${input} w-36 mt-1`} /></label>
                                        <p className="text-sm font-medium ml-auto">{naira(unit(l) * l.quantity)}</p>
                                    </div>
                                    {l.tracking === 'SERIALIZED' && (
                                        <div className="bg-blue-50 rounded-lg p-3 space-y-2">
                                            <p className="text-xs text-blue-900">Scan or pick the IMEI of each unit sold</p>
                                            {l.serials.map((s, i) => <input key={i} list={`pos-${l.variantId}`} required value={s} onChange={(e) => update(l.variantId, { serials: l.serials.map((x, j) => (j === i ? e.target.value.trim() : x)) })} placeholder={`IMEI #${i + 1}`} className={`${input} font-mono`} />)}
                                            <datalist id={`pos-${l.variantId}`}>{(serialPool[l.variantId] || []).filter((u) => !l.serials.includes(u.imei1 || u.serialNumber)).map((u) => <option key={u.id} value={u.imei1 || u.serialNumber} />)}</datalist>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </Card>
            </div>
            <div className="space-y-4 xl:sticky xl:top-20">
                <Card title="Customer (optional)">
                    <div className="space-y-3">
                        <input className={input} placeholder="Name" value={c.customerName} onChange={(e) => setC({ ...c, customerName: e.target.value })} />
                        <input className={input} placeholder="Phone (records purchase history & warranty)" value={c.customerPhone} onChange={(e) => setC({ ...c, customerPhone: e.target.value })} inputMode="tel" />
                        <input className={input} placeholder="Email" type="email" value={c.customerEmail} onChange={(e) => setC({ ...c, customerEmail: e.target.value })} />
                        <select className={input} value={c.channel} onChange={(e) => setC({ ...c, channel: e.target.value })}>{['IN_STORE', 'PHONE', 'WHATSAPP'].map((x) => <option key={x} value={x}>{label(x)} sale</option>)}</select>
                    </div>
                </Card>
                <Card title="Payment">
                    <div className="space-y-3 text-sm">
                        <div className="grid grid-cols-2 gap-2">{['CASH', 'POS', 'BANK_TRANSFER', 'OTHER'].map((m) => <button type="button" key={m} onClick={() => setC({ ...c, paymentMethod: m })} className={`py-2 rounded-lg border text-sm ${c.paymentMethod === m ? 'bg-slate-800 text-white border-slate-800' : 'border-slate-300'}`}>{label(m)}</button>)}</div>
                        {c.paymentMethod !== 'CASH' && <input className={input} placeholder="Reference (POS slip / transfer ref)" value={c.reference} onChange={(e) => setC({ ...c, reference: e.target.value })} />}
                        {canOverride && <input className={input} type="number" step="0.01" placeholder="Discount (₦)" value={c.discount} onChange={(e) => setC({ ...c, discount: e.target.value })} />}
                        <input className={input} placeholder="Note" value={c.note} onChange={(e) => setC({ ...c, note: e.target.value })} />
                        <dl className="pt-3 border-t border-slate-100 space-y-1">
                            <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{naira(subtotal)}</dd></div>
                            {discount > 0 && <div className="flex justify-between text-green-700"><dt>Discount</dt><dd>-{naira(discount)}</dd></div>}
                            <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{naira(total)}</dd></div>
                        </dl>
                        <button disabled={busy || !lines.length} className={`${btn.green} w-full py-3`}>{busy ? 'Recording…' : `Complete sale · ${naira(total)}`}</button>
                        <p className="text-xs text-slate-500">Only complete the sale after you've received the money.</p>
                    </div>
                </Card>
            </div>
        </form>
    )
}
