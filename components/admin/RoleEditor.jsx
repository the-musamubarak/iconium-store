'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { api } from '@/lib/client/api'
import { btn } from './ui'

export default function RoleEditor({ roles, permissions, editable }) {
    const router = useRouter()
    const [state, setState] = useState(Object.fromEntries(roles.map((r) => [r.id, new Set(r.permissions)])))
    const [busy, setBusy] = useState(null)
    const toggle = (rid, p) => setState((s) => { const n = new Set(s[rid]); n.has(p) ? n.delete(p) : n.add(p); return { ...s, [rid]: n } })
    const save = async (r) => {
        setBusy(r.id)
        try { await api(`admin/roles/${r.id}`, { method: 'PUT', body: { permissions: [...state[r.id]] } }); toast.success(`${r.name} updated`); router.refresh() }
        catch (e) { toast.error(e.message) } finally { setBusy(null) }
    }
    return (
        <div className="overflow-x-auto bg-white border border-slate-200 rounded-xl">
            <table className="text-sm min-w-full">
                <thead className="bg-slate-50 text-xs text-slate-600"><tr><th className="text-left px-4 py-3 sticky left-0 bg-slate-50">Permission</th>{roles.map((r) => <th key={r.id} className="px-3 py-3 text-center whitespace-nowrap">{r.name}</th>)}</tr></thead>
                <tbody className="divide-y divide-slate-100">
                    {Object.entries(permissions).map(([p, l]) => (
                        <tr key={p}><td className="px-4 py-2 sticky left-0 bg-white">{l}<span className="block text-[10px] font-mono text-slate-400">{p}</span></td>
                            {roles.map((r) => <td key={r.id} className="text-center"><input type="checkbox" checked={r.key === 'OWNER' || state[r.id].has(p)} disabled={!editable || r.key === 'OWNER'} onChange={() => toggle(r.id, p)} className="accent-slate-800 size-4" /></td>)}</tr>
                    ))}
                    {editable && <tr><td className="sticky left-0 bg-white" />{roles.map((r) => <td key={r.id} className="text-center py-3">{r.key !== 'OWNER' && <button onClick={() => save(r)} disabled={busy === r.id} className={`${btn.primary} !px-3 !py-1 !text-xs`}>{busy === r.id ? '…' : 'Save'}</button>}</td>)}</tr>}
                </tbody>
            </table>
        </div>
    )
}
