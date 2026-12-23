'use client'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '@/lib/client/api'
import { btn, input } from './ui'

export default function ChangePasswordForm() {
    const [cur, setCur] = useState(''), [pw, setPw] = useState(''), [pw2, setPw2] = useState(''), [busy, setBusy] = useState(false)
    const submit = async (e) => {
        e.preventDefault()
        if (pw !== pw2) return toast.error('New passwords do not match')
        setBusy(true)
        try { await api('auth/change-password', { method: 'POST', body: { currentPassword: cur, newPassword: pw } }); toast.success('Password changed'); window.location.href = '/admin' }
        catch (err) { toast.error(err.message) } finally { setBusy(false) }
    }
    return (
        <form onSubmit={submit} className="space-y-4">
            <label className="block text-sm">Current password<input type="password" className={`${input} mt-1`} value={cur} onChange={(e) => setCur(e.target.value)} required autoComplete="current-password" /></label>
            <label className="block text-sm">New password<input type="password" className={`${input} mt-1`} value={pw} onChange={(e) => setPw(e.target.value)} required minLength={10} autoComplete="new-password" /></label>
            <label className="block text-sm">Confirm new password<input type="password" className={`${input} mt-1`} value={pw2} onChange={(e) => setPw2(e.target.value)} required autoComplete="new-password" /></label>
            <p className="text-xs text-slate-500">At least 10 characters, with letters and numbers. Changing your password signs you out on other devices.</p>
            <button disabled={busy} className={btn.primary}>{busy ? 'Saving…' : 'Change password'}</button>
        </form>
    )
}
