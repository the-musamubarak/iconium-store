// Presentational admin primitives (usable from server and client components).
import Link from 'next/link'

export const cx = (...a) => a.filter(Boolean).join(' ')

export function PageHeader({ title, subtitle, actions, back }) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
            <div>
                {back && <Link href={back.href} className="text-xs text-slate-500 hover:text-slate-800">← {back.label}</Link>}
                <h1 className="text-2xl text-slate-800 font-semibold">{title}</h1>
                {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
    )
}

export function Card({ title, actions, children, className = '', pad = true }) {
    return (
        <section className={cx('bg-white border border-slate-200 rounded-xl', className)}>
            {(title || actions) && <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-100"><h2 className="font-medium text-slate-800">{title}</h2>{actions}</div>}
            <div className={pad ? 'p-5' : ''}>{children}</div>
        </section>
    )
}

export function Stat({ label, value, sub, trend, icon: Icon, tone = 'slate' }) {
    const tones = { slate: 'bg-slate-100 text-slate-600', green: 'bg-green-100 text-green-700', blue: 'bg-blue-100 text-blue-700', amber: 'bg-amber-100 text-amber-700', red: 'bg-red-100 text-red-700', violet: 'bg-violet-100 text-violet-700' }
    return (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3">
            {Icon && <span className={cx('size-10 rounded-lg grid place-items-center shrink-0', tones[tone])}><Icon size={20} /></span>}
            <div className="min-w-0">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="text-xl font-semibold text-slate-800 truncate">{value ?? '—'}</p>
                {(sub || trend != null) && (
                    <p className="text-xs text-slate-500 mt-0.5">
                        {trend != null && Number.isFinite(trend) && <span className={trend >= 0 ? 'text-green-700' : 'text-red-600'}>{trend >= 0 ? '▲' : '▼'} {Math.abs(trend).toFixed(0)}% </span>}
                        {sub}
                    </p>
                )}
            </div>
        </div>
    )
}

const BADGE = {
    PENDING: 'bg-amber-100 text-amber-800', CONFIRMED: 'bg-blue-100 text-blue-700', PROCESSING: 'bg-indigo-100 text-indigo-700', READY_FOR_DISPATCH: 'bg-violet-100 text-violet-700',
    SHIPPED: 'bg-cyan-100 text-cyan-800', DELIVERED: 'bg-green-100 text-green-700', CANCELLED: 'bg-slate-200 text-slate-600', RETURNED: 'bg-orange-100 text-orange-700', REFUNDED: 'bg-rose-100 text-rose-700',
    UNPAID: 'bg-slate-100 text-slate-600', AWAITING_CONFIRMATION: 'bg-amber-100 text-amber-800', PAID: 'bg-green-100 text-green-700', PARTIALLY_REFUNDED: 'bg-orange-100 text-orange-700',
    PUBLISHED: 'bg-green-100 text-green-700', DRAFT: 'bg-slate-100 text-slate-600', ARCHIVED: 'bg-slate-200 text-slate-500',
    AVAILABLE: 'bg-green-100 text-green-700', RESERVED: 'bg-amber-100 text-amber-800', SOLD: 'bg-blue-100 text-blue-700', DAMAGED: 'bg-red-100 text-red-700',
    ACTIVE: 'bg-green-100 text-green-700', SUSPENDED: 'bg-amber-100 text-amber-800', DEACTIVATED: 'bg-slate-200 text-slate-500',
    ORDERED: 'bg-blue-100 text-blue-700', PARTIALLY_RECEIVED: 'bg-amber-100 text-amber-800', RECEIVED: 'bg-green-100 text-green-700',
    APPROVED: 'bg-green-100 text-green-700', REJECTED: 'bg-red-100 text-red-700', ACCEPTED: 'bg-green-100 text-green-700',
    ONLINE: 'bg-sky-100 text-sky-700', IN_STORE: 'bg-violet-100 text-violet-700', PHONE: 'bg-slate-100 text-slate-700', WHATSAPP: 'bg-green-100 text-green-700',
}
export const label = (s) => String(s || '').replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())
export function Badge({ value, children, className = '' }) {
    return <span className={cx('inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap', BADGE[value] || 'bg-slate-100 text-slate-700', className)}>{children || label(value)}</span>
}

export function Table({ head, children, empty = 'Nothing here yet.', className = '' }) {
    const hasRows = Array.isArray(children) ? children.flat().filter(Boolean).length > 0 : !!children
    return (
        <div className={cx('overflow-x-auto bg-white border border-slate-200 rounded-xl', className)}>
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
                    <tr>{head.map((h, i) => <th key={i} className={cx('px-4 py-3 font-medium whitespace-nowrap', typeof h === 'object' && h?.className)}>{typeof h === 'object' ? h?.label : h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">{hasRows ? children : <tr><td colSpan={head.length} className="px-4 py-10 text-center text-slate-400">{empty}</td></tr>}</tbody>
            </table>
        </div>
    )
}
export const Td = ({ children, className = '' }) => <td className={cx('px-4 py-3 align-middle', className)}>{children}</td>

export function Pagination({ page, pages, basePath, params = {} }) {
    if (!pages || pages <= 1) return null
    const href = (p) => { const q = new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => v)), page: String(p) }); return `${basePath}?${q}` }
    const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 2)
    return (
        <nav className="flex flex-wrap items-center gap-1.5 mt-4 text-sm">
            {nums.map((n, i) => (
                <span key={n} className="flex items-center gap-1.5">
                    {i > 0 && n - nums[i - 1] > 1 && <span className="text-slate-400">…</span>}
                    <Link href={href(n)} className={cx('min-w-8 h-8 px-2 grid place-items-center rounded-md border', n === page ? 'bg-slate-800 border-slate-800 text-white' : 'border-slate-300 hover:bg-slate-100')}>{n}</Link>
                </span>
            ))}
        </nav>
    )
}

export function EmptyState({ title, text, action }) {
    return <div className="text-center py-16 bg-white border border-dashed border-slate-300 rounded-xl"><p className="font-medium text-slate-700">{title}</p>{text && <p className="text-sm text-slate-500 mt-1">{text}</p>}{action && <div className="mt-4">{action}</div>}</div>
}

export const btn = {
    primary: 'inline-flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-900 text-white text-sm px-4 py-2 rounded-lg disabled:opacity-50 transition',
    green: 'inline-flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white text-sm px-4 py-2 rounded-lg disabled:opacity-50 transition',
    danger: 'inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white text-sm px-4 py-2 rounded-lg disabled:opacity-50 transition',
    ghost: 'inline-flex items-center justify-center gap-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm px-4 py-2 rounded-lg disabled:opacity-50 transition',
    link: 'text-sm text-blue-700 hover:underline',
}
export const input = 'w-full border border-slate-300 rounded-lg px-3 py-2 text-sm outline-none focus:border-slate-600 bg-white disabled:bg-slate-50'

export const fmtDate = (d, opts = { dateStyle: 'medium' }) => (d ? new Date(d).toLocaleString('en-NG', { timeZone: 'Africa/Lagos', ...opts }) : '—')
export const fmtDateTime = (d) => fmtDate(d, { dateStyle: 'medium', timeStyle: 'short' })

export function FilterBar({ action, children }) {
    return <form action={action} className="flex flex-wrap items-end gap-2 mb-4">{children}<button className={btn.ghost}>Filter</button></form>
}
