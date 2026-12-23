import { PageHeader } from '@/components/admin/ui'
import PosTerminal from '@/components/admin/PosTerminal'
import { requireStaffPage, has } from '@/lib/server/admin-page'
export const metadata = { title: 'New in-store sale' }
export default async function PosPage() {
    const user = await requireStaffPage('pos.sell')
    return (<div><PageHeader title="New in-store sale" subtitle="Walk-in, phone or WhatsApp sale — stock and IMEIs update immediately." /><PosTerminal canOverride={has(user, 'products.update')} /></div>)
}
