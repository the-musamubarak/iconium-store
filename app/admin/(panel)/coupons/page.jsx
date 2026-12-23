import { PageHeader, Table, Td, Badge, fmtDate } from '@/components/admin/ui'
import { FormModalButton, ActionButton } from '@/components/admin/client'
import { requireStaffPage } from '@/lib/server/admin-page'
import { listCoupons } from '@/lib/server/services/admin'
import { naira } from '@/lib/money'

export const metadata = { title: 'Coupons' }
const fields = [
    { name: 'code', label: 'Code', required: true, placeholder: 'WELCOME5' }, { name: 'type', label: 'Type', type: 'select', required: true, options: [{ value: 'PERCENT', label: 'Percentage off' }, { value: 'FIXED', label: 'Fixed amount off (₦)' }], default: 'PERCENT' },
    { name: 'value', label: 'Value (percent, or naira for fixed)', type: 'number', required: true, min: 1 }, { name: 'maxDiscountKobo', label: 'Maximum discount', type: 'money', nullable: true },
    { name: 'minOrderKobo', label: 'Minimum order', type: 'money' }, { name: 'usageLimit', label: 'Total uses allowed', type: 'number', help: 'Leave empty for unlimited' },
    { name: 'startsAt', label: 'Starts', type: 'datetime' }, { name: 'expiresAt', label: 'Expires', type: 'datetime' },
    { name: 'description', label: 'Description (shown to customers)', col: 2 },
    { name: 'isPublic', label: 'Show in the top banner', type: 'checkbox' }, { name: 'isActive', label: 'Active', type: 'checkbox', default: true },
]

export default async function CouponsPage() {
    await requireStaffPage('coupons.manage')
    const coupons = await listCoupons()
    return (
        <div>
            <PageHeader title="Coupons" subtitle="Discount codes customers enter at checkout." actions={<FormModalButton label="+ New coupon" title="New coupon" fields={fields} path="admin/coupons" transform="coupon" wide />} />
            <Table head={['Code', 'Discount', 'Conditions', 'Used', 'Validity', 'Status', '']} empty="No coupons yet">
                {coupons.map((c) => (
                    <tr key={c.id}>
                        <Td className="font-mono font-medium">{c.code}{c.isPublic && <span className="ml-2 text-[10px] bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded font-sans">banner</span>}<span className="block text-xs text-slate-500 font-sans">{c.description}</span></Td>
                        <Td>{c.type === 'PERCENT' ? `${c.value}%` : naira(c.value)}{c.maxDiscountKobo ? <span className="block text-xs text-slate-500">max {naira(c.maxDiscountKobo)}</span> : null}</Td>
                        <Td className="text-xs">{c.minOrderKobo ? `Min ${naira(c.minOrderKobo)}` : 'No minimum'}</Td>
                        <Td>{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</Td>
                        <Td className="text-xs">{c.startsAt ? fmtDate(c.startsAt) : 'Now'} → {c.expiresAt ? fmtDate(c.expiresAt) : 'No expiry'}</Td>
                        <Td><Badge value={c.isActive ? 'ACTIVE' : 'DEACTIVATED'} /></Td>
                        <Td className="text-right whitespace-nowrap"><ActionButton path={`admin/coupons/${c.id}`} method="PATCH" body={{ isActive: !c.isActive }} success={c.isActive ? `${c.code} deactivated` : `${c.code} activated`}
                            className={c.isActive ? 'text-sm text-red-700 mr-4' : 'text-sm text-green-700 mr-4'}>{c.isActive ? 'Deactivate' : 'Activate'}</ActionButton><FormModalButton label="Edit" buttonClass="text-sm text-blue-700" title={`Edit ${c.code}`} fields={fields} path={`admin/coupons/${c.id}`} method="PUT" transform="coupon" wide initial={{ ...c, value: c.type === 'FIXED' ? c.value / 100 : c.value }} /></Td>
                    </tr>
                ))}
            </Table>
        </div>
    )
}
