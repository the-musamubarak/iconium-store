import { PageHeader } from '@/components/admin/ui'
import PurchaseOrderForm from '@/components/admin/PurchaseOrderForm'
import { requireStaffPage } from '@/lib/server/admin-page'
import { listSuppliers } from '@/lib/server/services/purchasing'
export const metadata = { title: 'New purchase order' }
export default async function NewPO({ searchParams }) {
    await requireStaffPage(['purchasing.manage'])
    const sp = await searchParams
    const suppliers = await listSuppliers({})
    return (<div><PageHeader back={{ href: '/admin/purchase-orders', label: 'Purchase orders' }} title="New purchase order" />
        <PurchaseOrderForm suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))} initial={{ supplierId: sp.supplierId || '' }} /></div>)
}
