import { notFound } from 'next/navigation'
import { PageHeader, Card, Table, Td, Badge, fmtDateTime, label } from '@/components/admin/ui'
import StaffEditor from '@/components/admin/StaffEditor'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { getStaff, listRoles } from '@/lib/server/services/admin'
import { PERMISSIONS } from '@/lib/permissions'
import { AppError } from '@/lib/server/errors'

export const metadata = { title: 'Staff member' }
export default async function StaffMember({ params }) {
    const user = await requireStaffPage('staff.view')
    const { id } = await params
    let s
    try { s = await getStaff(id) } catch (e) { if (e instanceof AppError) notFound(); throw e }
    const roles = await listRoles()
    return (
        <div className="space-y-6">
            <PageHeader back={{ href: '/admin/staff', label: 'Staff' }} title={<span className="flex items-center gap-2">{s.name} <Badge value={s.status} /></span>} subtitle={`${s.email} · ${s.role_name} · joined ${fmtDateTime(s.created_at)}`} />
            {has(user, 'staff.manage') && <StaffEditor staff={JSON.parse(JSON.stringify(s))} roles={JSON.parse(JSON.stringify(roles.filter((r) => r.key !== 'OWNER' || user.roleKey === 'OWNER')))} permissions={PERMISSIONS} isSelf={s.id === user.id} />}
            <div className="grid xl:grid-cols-2 gap-6">
                <Card title="Sign-in history" pad={false}>
                    <Table head={['When', 'Result', 'IP / device']} empty="No sign-ins yet">
                        {s.logins.map((l, i) => <tr key={i}><Td className="text-xs whitespace-nowrap">{fmtDateTime(l.created_at)}</Td><Td>{l.success ? <Badge value="APPROVED">Success</Badge> : <Badge value="REJECTED">{label(l.reason || 'failed')}</Badge>}</Td><Td className="text-xs text-slate-500 max-w-xs truncate">{l.ip} · {l.user_agent}</Td></tr>)}
                    </Table>
                </Card>
                <Card title="Recent activity" pad={false}>
                    <Table head={['When', 'Action', 'Record']} empty="No activity yet">
                        {s.activity.map((a, i) => <tr key={i}><Td className="text-xs whitespace-nowrap">{fmtDateTime(a.created_at)}</Td><Td className="font-mono text-xs">{a.action}</Td><Td className="text-xs text-slate-500">{a.entity_type} {a.data?.number || a.data?.name || a.data?.sku || ''}</Td></tr>)}
                    </Table>
                </Card>
            </div>
        </div>
    )
}
