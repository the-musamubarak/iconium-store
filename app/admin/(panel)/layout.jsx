import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import AdminShell from '@/components/admin/AdminShell'
import { getCurrentUser } from '@/lib/server/auth'

export const dynamic = 'force-dynamic'
export const metadata = { title: { default: 'Admin', template: '%s · ICONIUM Admin' }, robots: { index: false, follow: false } }

export default async function PanelLayout({ children }) {
    const user = await getCurrentUser()
    if (!user) redirect('/admin/login')
    const path = (await headers()).get('x-pathname') || ''
    if (user.mustChangePassword && !path.startsWith('/admin/account')) redirect('/admin/account?force=1')
    return <AdminShell user={{ id: user.id, name: user.name, email: user.email, roleName: user.roleName, roleKey: user.roleKey, permissions: user.permissions }}>{children}</AdminShell>
}
