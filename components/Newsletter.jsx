'use client'
import { useState } from 'react'
import toast from 'react-hot-toast'
import Title from './Title'
import { api } from '@/lib/client/api'

export default function Newsletter() {
    const [email, setEmail] = useState('')
    const [busy, setBusy] = useState(false)
    const submit = async (e) => {
        e.preventDefault()
        setBusy(true)
        try { await api('newsletter', { method: 'POST', body: { email } }); toast.success("You're subscribed!"); setEmail('') }
        catch (err) { toast.error(err.message) } finally { setBusy(false) }
    }
    return (
        <div className='flex flex-col items-center mx-4 my-28'>
            <Title title='Join our newsletter' description='Get exclusive deals, new arrivals and restock alerts — no spam.' visibleButton={false} />
            <form onSubmit={submit} className='flex bg-slate-100 text-sm p-1 rounded-full w-full max-w-xl my-10 border-2 border-white ring ring-slate-200'>
                <input required type='email' value={email} onChange={(e) => setEmail(e.target.value)} className='flex-1 pl-5 outline-none bg-transparent min-w-0' placeholder='Enter your email address' aria-label='Email address' />
                <button disabled={busy} className='font-medium bg-green-500 text-white px-7 py-3 rounded-full hover:scale-103 active:scale-95 transition disabled:opacity-60'>{busy ? 'Saving…' : 'Get Updates'}</button>
            </form>
        </div>
    )
}
