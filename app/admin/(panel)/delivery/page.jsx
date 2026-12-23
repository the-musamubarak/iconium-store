import { PageHeader, Table, Td, Badge } from '@/components/admin/ui'
import { FormModalButton } from '@/components/admin/client'
import { requireStaffPage } from '@/lib/server/admin-page'
import { listZones } from '@/lib/server/services/admin'
import { naira } from '@/lib/money'
import { NG_STATES, stateName } from '@/lib/ng'

export const metadata = { title: 'Delivery zones' }
const fields = [
    { name: 'name', label: 'Zone name', required: true, col: 2 }, { name: 'states', label: 'States in this zone (leave empty for a fallback "rest of Nigeria" zone)', type: 'multiselect', options: NG_STATES.map((s) => ({ value: s.code, label: s.name })) },
    { name: 'feeKobo', label: 'Delivery fee', type: 'money', required: true }, { name: 'freeThresholdKobo', label: 'Free delivery on orders over', type: 'money', nullable: true },
    { name: 'etaMinDays', label: 'Min days', type: 'number', required: true, default: 1 }, { name: 'etaMaxDays', label: 'Max days', type: 'number', required: true, default: 3 },
    { name: 'sortOrder', label: 'Priority (lower first)', type: 'number', default: 0 }, { name: 'isActive', label: 'Active', type: 'checkbox', default: true },
]
export default async function DeliveryPage() {
    await requireStaffPage('delivery.manage')
    const zones = await listZones()
    const covered = new Set(zones.filter((z) => z.isActive).flatMap((z) => z.states))
    const missing = NG_STATES.filter((s) => !covered.has(s.code))
    const hasFallback = zones.some((z) => z.isActive && !z.states.length)
    return (
        <div>
            <PageHeader title="Delivery zones" subtitle="Set delivery fees, free-delivery thresholds and timelines by state." actions={<FormModalButton label="+ New zone" title="New delivery zone" fields={fields} path="admin/delivery-zones" wide />} />
            {missing.length > 0 && !hasFallback && <p className="mb-4 text-sm bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3">No delivery to: {missing.map((s) => s.name).join(', ')}. Customers in these states can only choose pickup. Add them to a zone or create a fallback zone with no states.</p>}
            <Table head={['Zone', 'States', 'Fee', 'Free over', 'Timeline', 'Status', '']}>
                {zones.map((z) => (
                    <tr key={z.id}><Td className="font-medium">{z.name}</Td><Td className="text-xs max-w-md">{z.states.length ? z.states.map(stateName).join(', ') : <i>All other states</i>}</Td><Td>{naira(z.feeKobo)}</Td><Td>{z.freeThresholdKobo ? naira(z.freeThresholdKobo) : '—'}</Td><Td>{z.etaMinDays}–{z.etaMaxDays} days</Td><Td><Badge value={z.isActive ? 'ACTIVE' : 'DEACTIVATED'} /></Td>
                        <Td className="text-right"><FormModalButton label="Edit" buttonClass="text-sm text-blue-700" title={`Edit ${z.name}`} fields={fields} path={`admin/delivery-zones/${z.id}`} method="PUT" initial={z} wide /></Td></tr>
                ))}
            </Table>
        </div>
    )
}
