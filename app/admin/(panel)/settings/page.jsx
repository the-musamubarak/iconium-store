import { PageHeader, Card } from '@/components/admin/ui'
import SettingsForm from '@/components/admin/SettingsForm'
import { requireStaffPage } from '@/lib/server/admin-page'
import { getStoreSettings } from '@/lib/server/settings'

export const metadata = { title: 'Store settings' }
export default async function SettingsPage() {
    await requireStaffPage('settings.manage')
    const s = await getStoreSettings()
    const placeholder = s.accountNumber === '0123456789' || s.whatsappNumber === '08000000000'
    return (
        <div className="max-w-4xl">
            <PageHeader title="Store settings" subtitle="Business details, bank account for transfers, WhatsApp number and checkout rules." />
            {placeholder && <p className="mb-4 text-sm bg-red-50 border border-red-200 text-red-800 rounded-lg p-3"><b>Action needed:</b> the bank account and/or WhatsApp number are still the demo placeholders. Replace them before taking real orders.</p>}
            <SettingsForm initial={s} />
        </div>
    )
}
