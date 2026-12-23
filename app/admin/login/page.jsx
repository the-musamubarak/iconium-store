import { redirect } from 'next/navigation'
import LoginForm from '@/components/admin/LoginForm'
import Logo from '@/components/Logo'
import { getCurrentUser } from '@/lib/server/auth'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Staff sign in', robots: { index: false, follow: false } }

export default async function LoginPage({ searchParams }) {
    const sp = await searchParams
    if (await getCurrentUser()) redirect(sp.next?.startsWith('/admin') ? sp.next : '/admin')
    return (
        <div className="min-h-screen grid place-items-center bg-slate-50 px-6">
            <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
                <Logo href="/" />
                <h1 className="text-xl font-semibold text-slate-800 mt-6">Staff sign in</h1>
                <p className="text-sm text-slate-500">Back office for ICONIUM staff only.</p>
                <LoginForm next={sp.next?.startsWith('/admin') ? sp.next : '/admin'} />
            </div>
        </div>
    )
}
