import { PageHeader } from '@/components/admin/ui'
import RoleEditor from '@/components/admin/RoleEditor'
import { requireStaffPage } from '@/lib/server/admin-page'
import { listRoles } from '@/lib/server/services/admin'
import { PERMISSIONS } from '@/lib/permissions'

export const metadata = { title: 'Role permissions' }
export default async function RolesPage() {
    const user = await requireStaffPage('staff.view')
    const roles = await listRoles()
    return (<div><PageHeader back={{ href: '/admin/staff', label: 'Staff' }} title="Role permissions" subtitle={user.roleKey === 'OWNER' ? 'Default permissions for each role. Individual staff can have extra or fewer permissions.' : 'Only the owner can change role permissions.'} />
        <RoleEditor roles={JSON.parse(JSON.stringify(roles))} permissions={PERMISSIONS} editable={user.roleKey === 'OWNER'} /></div>)
}
