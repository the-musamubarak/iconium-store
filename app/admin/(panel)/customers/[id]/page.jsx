import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PageHeader, Card, Table, Td, Badge, Stat, btn, fmtDate } from '@/components/admin/ui'
import { FormModalButton } from '@/components/admin/client'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { getCustomer } from '@/lib/server/services/admin'
import { naira } from '@/lib/money'
import { NG_STATES, stateName } from '@/lib/ng'
import { waLink } from '@/lib/site'
import { AppError } from '@/lib/server/errors'

export const metadata = { title: 'Customer' }
export default async function CustomerPage({ params }) {
    const user = await requireStaffPage('customers.view')
    const { id } = await params
    let c
    try { c = await getCustomer(id) } catch (e) { if (e instanceof AppError) notFound(); throw e }
    const fields = [{ name: 'name', label: 'Name', required: true }, { name: 'phone', label: 'Phone', required: true }, { name: 'email', label: 'Email', type: 'email' },
        { name: 'state', label: 'State', type: 'select', options: NG_STATES.map((s) => ({ value: s.code, label: s.name })) }, { name: 'city', label: 'City' }, { name: 'address', label: 'Address' }, { name: 'notes', label: 'Notes', type: 'textarea' }]
    return (
        <div className="space-y-6">
            <PageHeader back={{ href: '/admin/customers', label: 'Customers' }} title={c.name} subtitle={`Customer since ${fmtDate(c.createdAt)}`}
                actions={<><a href={waLink(c.phone)} target="_blank" className={btn.ghost}>WhatsApp</a>{has(user, 'customers.manage') && <FormModalButton label="Edit" buttonClass={btn.ghost} title="Edit customer" fields={fields} path={`admin/customers/${c.id}`} method="PUT" initial={c} />}</>} />
            <div className="grid sm:grid-cols-3 gap-3"><Stat label="Orders" value={c.orderCount} /><Stat label="Lifetime spend" value={naira(c.lifetimeKobo)} tone="green" /><Stat label="Devices (IMEI)" value={c.devices.length} tone="blue" /></div>
            <div className="grid lg:grid-cols-3 gap-6">
                <Card title="Contact"><dl className="text-sm space-y-2"><div><dt className="text-xs text-slate-500">Phone</dt><dd>{c.phone}</dd></div>{c.email && <div><dt className="text-xs text-slate-500">Email</dt><dd>{c.email}</dd></div>}<div><dt className="text-xs text-slate-500">Address</dt><dd>{[c.address, c.city, stateName(c.state)].filter(Boolean).join(', ') || '—'}</dd></div>{c.notes && <div><dt className="text-xs text-slate-500">Notes</dt><dd className="whitespace-pre-line">{c.notes}</dd></div>}</dl></Card>
                <div className="lg:col-span-2 space-y-6">
                    <Card title="Order history" pad={false}><Table head={['Order', 'Status', 'Total', 'Date']}>{c.orders.map((o) => <tr key={o.id}><Td><Link href={`/admin/orders/${o.id}`} className="text-blue-700">{o.number}</Link></Td><Td><div className="flex gap-1"><Badge value={o.status} /><Badge value={o.payment_status} /></div></Td><Td>{naira(o.total_kobo)}</Td><Td className="text-xs text-slate-500">{fmtDate(o.placed_at)}</Td></tr>)}</Table></Card>
                    <Card title="Devices bought (warranty)" pad={false}><Table head={['IMEI / serial', 'Product', 'Order', 'Sold']} empty="No serialised devices">{c.devices.map((d, i) => <tr key={i}><Td className="font-mono text-xs">{d.imei1 || d.serial_number}</Td><Td>{d.product_name}<span className="block text-xs text-slate-500">{d.variant_name}</span></Td><Td>{d.number}</Td><Td className="text-xs">{fmtDate(d.sold_at)}</Td></tr>)}</Table></Card>
                </div>
            </div>
        </div>
    )
}
