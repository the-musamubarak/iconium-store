'use client'
// Interactive admin helpers: modal, API action button, generic form builder.
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { X } from 'lucide-react'
import { api } from '@/lib/client/api'
import { btn, input, cx } from './ui'
import { toKobo, toNaira } from '@/lib/money'

export function Modal({ open, onClose, title, children, wide = false }) {
    useEffect(() => {
        if (!open) return
        const onKey = (e) => e.key === 'Escape' && onClose?.()
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [open, onClose])
    if (!open) return null
    return (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-start justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
            <div className={cx('bg-white rounded-xl shadow-xl w-full my-8', wide ? 'max-w-3xl' : 'max-w-lg')}>
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100"><h2 className="font-medium text-slate-800">{title}</h2><button onClick={onClose} aria-label="Close"><X size={18} /></button></div>
                <div className="p-5">{children}</div>
            </div>
        </div>
    )
}

/** Button that calls the API, toasts the result and refreshes server data. */
export function ActionButton({ path, method = 'POST', body, confirm, children, className = btn.ghost, success = 'Saved', onDone }) {
    const router = useRouter()
    const [busy, setBusy] = useState(false)
    const run = async () => {
        if (confirm && !window.confirm(confirm)) return
        setBusy(true)
        try { const r = await api(path, { method, body }); toast.success(success); onDone ? onDone(r) : router.refresh() }
        catch (e) { toast.error(e.message) } finally { setBusy(false) }
    }
    return <button type="button" onClick={run} disabled={busy} className={className}>{busy ? '…' : children}</button>
}

// <input type=datetime-local> wants local time as YYYY-MM-DDTHH:mm.
const localInput = (v) => { const d = new Date(v); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) }

// Named body transforms (functions can't be passed from server components, so pages reference them by name).
const TRANSFORMS = {
    // FIXED coupons are stored in kobo; the form asks for naira.
    coupon: (b) => ({ ...b, value: b.type === 'FIXED' ? Math.round(Number(b.value) * 100) : Number(b.value), startsAt: b.startsAt || null, expiresAt: b.expiresAt || null }),
}

/**
 * Generic form from field definitions.
 * field: { name, label, type: text|email|number|money|textarea|select|checkbox|date|datetime|multiselect, options:[{value,label}], required, help, col }
 * Money fields are shown in Naira and sent as kobo.
 */
export function EntityForm({ fields, initial = {}, path, method = 'POST', submitLabel = 'Save', onSaved, transform }) {
    const router = useRouter()
    const init = {}
    for (const f of fields) {
        const v = initial[f.name]
        init[f.name] = f.type === 'money' ? (v != null && v !== '' ? toNaira(v) : '') : f.type === 'checkbox' ? (v ?? f.default ?? false)
            : f.type === 'multiselect' ? (v || []) : f.type === 'datetime' ? (v ? localInput(v) : '') : f.type === 'date' ? (v ? String(v).slice(0, 10) : f.default || '') : (v ?? f.default ?? '')
    }
    const [vals, setVals] = useState(init)
    const [busy, setBusy] = useState(false)
    const [errors, setErrors] = useState({})
    const set = (k, v) => { setVals((x) => ({ ...x, [k]: v })); setErrors((x) => ({ ...x, [k]: undefined })) }
    const submit = async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
            let body = {}
            for (const f of fields) {
                if (f.readOnly) continue
                const v = vals[f.name]
                body[f.name] = f.type === 'money' ? (v === '' || v == null ? (f.nullable ? null : 0) : toKobo(v))
                    : f.type === 'number' ? (v === '' ? null : Number(v)) : f.type === 'checkbox' ? !!v : f.type === 'datetime' ? (v ? new Date(v).toISOString() : null) : v === '' ? null : v
            }
            if (transform) body = (typeof transform === 'string' ? TRANSFORMS[transform] : transform)(body)
            const r = await api(path, { method, body })
            toast.success('Saved')
            onSaved ? onSaved(r) : router.refresh()
        } catch (err) {
            if (err.details?.length) setErrors(Object.fromEntries(err.details.map((d) => [d.path.split('.')[0], d.message])))
            toast.error(err.message)
        } finally { setBusy(false) }
    }
    return (
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-4">
            {fields.map((f) => (
                <div key={f.name} className={cx(f.col === 2 || f.type === 'textarea' || f.type === 'multiselect' ? 'sm:col-span-2' : '', f.type === 'checkbox' && 'flex items-center')}>
                    {f.type === 'checkbox' ? (
                        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={!!vals[f.name]} onChange={(e) => set(f.name, e.target.checked)} className="accent-slate-800 size-4" /> {f.label}</label>
                    ) : (
                        <label className="block text-sm text-slate-700">{f.label}{f.required && ' *'}
                            {f.type === 'textarea' ? <textarea className={cx(input, 'mt-1')} rows={f.rows || 3} value={vals[f.name]} onChange={(e) => set(f.name, e.target.value)} required={f.required} />
                                : f.type === 'select' ? (
                                    <select className={cx(input, 'mt-1')} value={vals[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} required={f.required}>
                                        {!f.required && <option value="">—</option>}{f.required && !vals[f.name] && <option value="">Select…</option>}
                                        {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                                    </select>
                                ) : f.type === 'multiselect' ? (
                                    <div className="mt-1 flex flex-wrap gap-1.5 max-h-48 overflow-auto border border-slate-200 rounded-lg p-2">
                                        {f.options.map((o) => {
                                            const on = vals[f.name].includes(o.value)
                                            return <button type="button" key={o.value} onClick={() => set(f.name, on ? vals[f.name].filter((x) => x !== o.value) : [...vals[f.name], o.value])} className={cx('px-2 py-1 rounded text-xs border', on ? 'bg-slate-800 text-white border-slate-800' : 'border-slate-300 text-slate-600')}>{o.label}</button>
                                        })}
                                    </div>
                                ) : (
                                    <div className="relative mt-1">
                                        {f.type === 'money' && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">₦</span>}
                                        <input className={cx(input, f.type === 'money' && 'pl-7')} type={f.type === 'money' ? 'number' : f.type === 'datetime' ? 'datetime-local' : f.type || 'text'} step={f.type === 'money' ? '0.01' : undefined}
                                            value={vals[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} required={f.required} readOnly={f.readOnly} placeholder={f.placeholder} min={f.min} />
                                    </div>
                                )}
                        </label>
                    )}
                    {f.help && <p className="text-xs text-slate-500 mt-1">{f.help}</p>}
                    {errors[f.name] && <p className="text-xs text-red-600 mt-1">{errors[f.name]}</p>}
                </div>
            ))}
            <div className="sm:col-span-2 flex justify-end"><button disabled={busy} className={btn.primary}>{busy ? 'Saving…' : submitLabel}</button></div>
        </form>
    )
}

/** "New X" / "Edit" button that opens an EntityForm in a modal. */
export function FormModalButton({ label, title, buttonClass = btn.primary, wide, ...formProps }) {
    const [open, setOpen] = useState(false)
    const router = useRouter()
    return (
        <>
            <button type="button" onClick={() => setOpen(true)} className={buttonClass}>{label}</button>
            <Modal open={open} onClose={() => setOpen(false)} title={title || label} wide={wide}>
                <EntityForm {...formProps} onSaved={(r) => { setOpen(false); formProps.onSaved ? formProps.onSaved(r) : router.refresh() }} />
            </Modal>
        </>
    )
}

/** Listens for 'icn:reauth' and asks for the password before retrying sensitive API calls. */
export function ReauthDialog() {
    const [pending, setPending] = useState(null)
    const [pw, setPw] = useState('')
    const [busy, setBusy] = useState(false)
    useEffect(() => {
        const h = (e) => { setPending(() => e.detail.resolve); setPw('') }
        window.addEventListener('icn:reauth', h)
        return () => window.removeEventListener('icn:reauth', h)
    }, [])
    const close = (ok) => { pending?.(ok); setPending(null) }
    const submit = async (e) => {
        e.preventDefault(); setBusy(true)
        try { await api('auth/reauth', { method: 'POST', body: { password: pw }, retryReauth: false }); close(true) }
        catch (err) { toast.error(err.message) } finally { setBusy(false) }
    }
    return (
        <Modal open={!!pending} onClose={() => close(false)} title="Confirm it's you">
            <form onSubmit={submit} className="space-y-4">
                <p className="text-sm text-slate-600">This is a sensitive action. Enter your password to continue.</p>
                <input type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} className={input} placeholder="Your password" required autoComplete="current-password" />
                <div className="flex justify-end gap-2"><button type="button" onClick={() => close(false)} className={btn.ghost}>Cancel</button><button disabled={busy} className={btn.primary}>{busy ? 'Checking…' : 'Confirm'}</button></div>
            </form>
        </Modal>
    )
}
