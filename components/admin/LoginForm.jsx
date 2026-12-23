'use client'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { api } from '@/lib/client/api'
import { btn, input } from './ui'

export default function LoginForm({ next }) {
    const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [busy, setBusy] = useState(false)
    const submit = async (e) => {
        e.preventDefault(); setBusy(true)
        try {
            const r = await api('auth/login', { method: 'POST', body: { email, password } })
            window.location.href = r.mustChangePassword ? '/admin/account?force=1' : next
        } catch (err) { toast.error(err.message); setBusy(false) }
    }
    return (
        <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block text-sm text-slate-700">Email<input className={`${input} mt-1`} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="block text-sm text-slate-700">Password<input className={`${input} mt-1`} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            <button disabled={busy} className={`${btn.primary} w-full py-2.5`}>{busy ? 'Signing in…' : 'Sign in'}</button>
            <p className="text-xs text-slate-500">Forgot your password? Ask the store owner to reset it from Staff &amp; roles.</p>
        </form>
    )
}
