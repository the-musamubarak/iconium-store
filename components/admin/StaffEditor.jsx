'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { api } from '@/lib/client/api'
import { Card, btn, input, cx } from './ui'

export default function StaffEditor({ staff: s, roles, permissions, isSelf }) {
    const router = useRouter()
    const [roleId, setRoleId] = useState(s.role_id)
    const [status, setStatus] = useState(s.status)
    const [info, setInfo] = useState({ name: s.name, phone: s.phone || '', jobTitle: s.job_title || '' })
    const [ov, setOv] = useState(Object.fromEntries(s.overrides.map((o) => [o.permission, o.effect])))
    const [pw, setPw] = useState('')
    const [busy, setBusy] = useState(false)
    const role = roles.find((r) => r.id === roleId)
    const isOwnerRole = role?.key === 'OWNER'
    const base = new Set(role?.permissions || [])
    const effective = (p) => (isOwnerRole ? true : ov[p] === 'GRANT' ? true : ov[p] === 'DENY' ? false : base.has(p))
    const toggle = (p) => setOv((o) => { const now = effective(p); const want = !now; const n = { ...o }; if (want === base.has(p)) delete n[p]; else n[p] = want ? 'GRANT' : 'DENY'; return n })

    const save = async () => {
        setBusy(true)
        try {
            await api(`admin/staff/${s.id}`, { method: 'PUT', body: { ...info, phone: info.phone || null, jobTitle: info.jobTitle || null, roleId, status, overrides: isOwnerRole ? undefined : Object.entries(ov).map(([permission, effect]) => ({ permission, effect })) } })
            toast.success('Staff member updated'); router.refresh()
        } catch (e) { toast.error(e.message) } finally { setBusy(false) }
    }
    const resetPw = async (e) => {
        e.preventDefault(); setBusy(true)
        try { await api(`admin/staff/${s.id}/password`, { method: 'POST', body: { password: pw } }); toast.success('Password reset — share it securely. They must change it at next sign-in.'); setPw(''); router.refresh() }
        catch (err) { toast.error(err.message) } finally { setBusy(false) }
    }
    return (
        <div className="grid xl:grid-cols-[1fr_360px] gap-6 items-start">
            <Card title="Permissions" actions={!isOwnerRole && Object.keys(ov).length > 0 && <button onClick={() => setOv({})} className="text-xs text-blue-700">Reset to role defaults</button>}>
                {isOwnerRole ? <p className="text-sm text-slate-500">Owners always have every permission.</p> : (
                    <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5">
                        {Object.entries(permissions).map(([p, l]) => (
                            <label key={p} className="flex items-start gap-2 text-sm py-1">
                                <input type="checkbox" checked={effective(p)} onChange={() => toggle(p)} className="mt-1 accent-slate-800" />
                                <span><span className={cx(ov[p] && 'font-medium')}>{l}</span><span className="block text-[11px] font-mono text-slate-400">{p}{ov[p] === 'GRANT' ? ' · added' : ov[p] === 'DENY' ? ' · removed' : ''}</span></span>
                            </label>
                        ))}
                    </div>
                )}
            </Card>
            <div className="space-y-6">
                <Card title="Account">
                    <div className="space-y-3 text-sm">
                        <label className="block">Name<input className={`${input} mt-1`} value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} /></label>
                        <label className="block">Phone<input className={`${input} mt-1`} value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} /></label>
                        <label className="block">Job title<input className={`${input} mt-1`} value={info.jobTitle} onChange={(e) => setInfo({ ...info, jobTitle: e.target.value })} /></label>
                        <label className="block">Role<select className={`${input} mt-1`} value={roleId} onChange={(e) => setRoleId(e.target.value)} disabled={isSelf}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
                        <label className="block">Status<select className={`${input} mt-1`} value={status} onChange={(e) => setStatus(e.target.value)} disabled={isSelf}><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended (temporarily blocked)</option><option value="DEACTIVATED">Deactivated (left the business)</option></select></label>
                        {isSelf && <p className="text-xs text-slate-500">You can't change your own role or status.</p>}
                        <button onClick={save} disabled={busy} className={`${btn.primary} w-full`}>Save changes</button>
                        <p className="text-xs text-slate-500">You'll be asked to confirm your password. Role or status changes sign the person out everywhere.</p>
                    </div>
                </Card>
                <Card title="Reset password">
                    <form onSubmit={resetPw} className="space-y-3">
                        <input className={input} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New temporary password" minLength={10} required />
                        <button disabled={busy} className={`${btn.ghost} w-full`}>Set temporary password</button>
                    </form>
                </Card>
            </div>
        </div>
    )
}
