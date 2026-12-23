import { PageHeader, Card } from '@/components/admin/ui'
import ChangePasswordForm from '@/components/admin/ChangePasswordForm'
import { requireStaffPage } from '@/lib/server/admin-page'
export const metadata = { title: 'My account' }
export default async function AccountPage({ searchParams }) {
    const user = await requireStaffPage()
    const sp = await searchParams
    return (
        <div className="max-w-xl">
            <PageHeader title="My account" subtitle={`${user.name} · ${user.email} · ${user.roleName}`} />
            {(sp.force || user.mustChangePassword) && <p className="mb-4 text-sm bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-3">You're using a temporary password. Choose a new one to continue.</p>}
            <Card title="Change password"><ChangePasswordForm /></Card>
        </div>
    )
}
