import Link from 'next/link'
import { PageHeader, Table, Td, Badge, btn, fmtDateTime } from '@/components/admin/ui'
import { FormModalButton } from '@/components/admin/client'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { listStaff, listRoles } from '@/lib/server/services/admin'

export const metadata = { title: 'Staff & roles' }
export default async function StaffPage() {
    const user = await requireStaffPage('staff.view')
    const [staff, roles] = await Promise.all([listStaff(), listRoles()])
    const roleOptions = roles.filter((r) => r.key !== 'OWNER' || user.roleKey === 'OWNER').map((r) => ({ value: r.id, label: r.name }))
    return (
        <div>
            <PageHeader title="Staff & roles" subtitle="Each staff member signs in with their own account. Everything they do is recorded in the audit log."
                actions={<>{<Link href="/admin/staff/roles" className={btn.ghost}>Role permissions</Link>}{has(user, 'staff.manage') && <FormModalButton label="+ Add staff" title="Create staff account" wide path="admin/staff"
                    fields={[{ name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email (used to sign in)', type: 'email', required: true }, { name: 'phone', label: 'Phone' }, { name: 'jobTitle', label: 'Job title' },
                        { name: 'roleId', label: 'Role', type: 'select', required: true, options: roleOptions, col: 2 }, { name: 'password', label: 'Temporary password', type: 'text', required: true, help: 'At least 10 characters with letters and numbers. They must change it at first sign-in.', col: 2 }]} />}</>} />
            <Table head={['Name', 'Role', 'Status', 'Last sign-in', '']}>
                {staff.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                        <Td><Link href={`/admin/staff/${s.id}`} className="font-medium text-blue-700">{s.name}</Link><span className="block text-xs text-slate-500">{s.email}{s.job_title ? ` · ${s.job_title}` : ''}</span></Td>
                        <Td>{s.role_name}{s.override_count > 0 && <span className="ml-2 text-[10px] bg-slate-100 px-1.5 py-0.5 rounded">+{s.override_count} custom</span>}</Td>
                        <Td><Badge value={s.status} />{s.must_change_password && <span className="block text-[10px] text-amber-700 mt-0.5">temporary password</span>}</Td>
                        <Td className="text-xs text-slate-500">{s.last_login_at ? fmtDateTime(s.last_login_at) : 'Never'}</Td>
                        <Td className="text-right"><Link href={`/admin/staff/${s.id}`} className="text-sm text-blue-700">Manage</Link></Td>
                    </tr>
                ))}
            </Table>
        </div>
    )
}
