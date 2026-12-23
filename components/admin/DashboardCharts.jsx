'use client'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { Loader2 } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { naira } from '@/lib/money'
import { Card, btn, input, label as humanize } from './ui'

const COLORS = ['#16a34a', '#2563eb', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899', '#64748b']
const short = (k) => { const n = Number(k) / 100; return n >= 1e6 ? `₦${(n / 1e6).toFixed(1)}m` : n >= 1e3 ? `₦${(n / 1e3).toFixed(0)}k` : `₦${n}` }
const fmtPeriod = (p, bucket) => { const d = new Date(p + 'T00:00:00'); return bucket === 'month' ? d.toLocaleDateString('en-NG', { month: 'short', year: '2-digit' }) : d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) }

export function RangePicker({ preset, from, to }) {
    const router = useRouter()
    const pathname = usePathname()
    const [pending, startTransition] = useTransition()
    const [f, setF] = useState(from), [t, setT] = useState(to)
    const [clicked, setClicked] = useState(null)
    // Keep the date boxes in step with the range the server actually applied.
    useEffect(() => { setF(from); setT(to) }, [from, to])
    useEffect(() => { if (!pending) setClicked(null) }, [pending])
    const go = (qs, key) => { setClicked(key); startTransition(() => router.push(`${pathname}?${qs}`, { scroll: false })) }
    const active = pending && clicked ? clicked : preset
    const presets = [['today', 'Today'], ['7d', '7 days'], ['30d', '30 days'], ['month', 'This month'], ['90d', '90 days'], ['year', 'This year'], ['12m', '12 months']]
    const submit = (e) => {
        e.preventDefault()
        if (!f || !t) return
        const [a, b] = f <= t ? [f, t] : [t, f]
        go(`from=${a}&to=${b}`, 'custom')
    }
    return (
        <div className="flex flex-wrap items-center gap-2">
            <div className={`flex flex-wrap rounded-lg border border-slate-300 overflow-hidden text-xs bg-white ${pending ? 'opacity-80' : ''}`} role="group" aria-label="Date range">
                {presets.map(([k, l]) => (
                    <button key={k} type="button" aria-pressed={active === k} disabled={pending} onClick={() => go(`preset=${k}`, k)}
                        className={`px-2.5 py-1.5 transition ${active === k ? 'bg-slate-800 text-white' : 'hover:bg-slate-100'} disabled:cursor-wait`}>{l}</button>
                ))}
            </div>
            <form onSubmit={submit} className="flex items-center gap-1">
                <input type="date" value={f} max={t || undefined} onChange={(e) => setF(e.target.value)} className={`${input} !py-1 !text-xs w-32 ${active === 'custom' || (!preset && !pending) ? 'ring-1 ring-slate-800' : ''}`} aria-label="From date" />
                <input type="date" value={t} min={f || undefined} onChange={(e) => setT(e.target.value)} className={`${input} !py-1 !text-xs w-32 ${active === 'custom' || (!preset && !pending) ? 'ring-1 ring-slate-800' : ''}`} aria-label="To date" />
                <button disabled={pending} className={`${btn.ghost} !py-1 !px-2 !text-xs`}>Go</button>
            </form>
            {pending && <span className="flex items-center gap-1 text-xs text-slate-500"><Loader2 size={14} className="animate-spin" /> Updating…</span>}
        </div>
    )
}

export function DashboardCharts({ data, showProfit }) {
    const series = data.series.map((p) => ({ ...p, label: fmtPeriod(p.period, data.range.bucket) }))
    const tip = (v, n) => [n === 'orders' ? v : naira(v), humanize(n)]
    return (
        <div className="grid xl:grid-cols-3 gap-6">
            <Card title={`Sales${showProfit ? ' & profit' : ''} by ${data.range.bucket}`} className="xl:col-span-2">
                <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={series} margin={{ left: 0, right: 8, top: 8 }}>
                            <defs>
                                <linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#16a34a" stopOpacity={0.3} /><stop offset="100%" stopColor="#16a34a" stopOpacity={0} /></linearGradient>
                                <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity={0.25} /><stop offset="100%" stopColor="#2563eb" stopOpacity={0} /></linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                            <XAxis dataKey="label" tick={{ fontSize: 11 }} tickMargin={6} minTickGap={16} />
                            <YAxis tickFormatter={short} tick={{ fontSize: 11 }} width={56} domain={[0, (max) => Math.max(max, 100000)]} />
                            <Tooltip formatter={tip} />
                            <Legend formatter={humanize} wrapperStyle={{ fontSize: 12 }} />
                            <Area type="monotone" dataKey="sales" stroke="#16a34a" fill="url(#gs)" strokeWidth={2} />
                            {showProfit && <Area type="monotone" dataKey="profit" stroke="#2563eb" fill="url(#gp)" strokeWidth={2} />}
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </Card>
            <Card title="Payment methods">
                <div className="h-72">
                    {data.paymentMethods.length ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie data={data.paymentMethods.map((m) => ({ name: humanize(m.name), value: Number(m.amount) }))} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                                    {data.paymentMethods.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                </Pie>
                                <Tooltip formatter={(v) => naira(v)} /><Legend wrapperStyle={{ fontSize: 12 }} />
                            </PieChart>
                        </ResponsiveContainer>
                    ) : <p className="text-sm text-slate-400 text-center pt-24">No payments in this period</p>}
                </div>
            </Card>
            {[['Sales by brand', data.byBrand], ['Sales by category', data.byCategory]].map(([title, rows]) => (
                <Card key={title} title={title}>
                    <div className="h-64">
                        {rows.length ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={rows.map((r) => ({ name: r.name, sales: Number(r.sales) }))} layout="vertical" margin={{ left: 10, right: 16 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" horizontal={false} />
                                    <XAxis type="number" tickFormatter={short} tick={{ fontSize: 11 }} />
                                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={110} />
                                    <Tooltip formatter={(v) => naira(v)} />
                                    <Bar dataKey="sales" radius={[0, 4, 4, 0]}>{rows.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        ) : <p className="text-sm text-slate-400 text-center pt-20">No sales in this period</p>}
                    </div>
                </Card>
            ))}
            <Card title="Orders by status">
                <div className="h-64">
                    {data.orderStatuses.length ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={data.orderStatuses.map((s) => ({ name: humanize(s.name), orders: s.n }))}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                                <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={50} />
                                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={30} />
                                <Tooltip /><Bar dataKey="orders" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : <p className="text-sm text-slate-400 text-center pt-20">No orders in this period</p>}
                </div>
            </Card>
        </div>
    )
}
