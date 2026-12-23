import { revalidatePath } from 'next/cache'
import { route } from '@/lib/server/route'
import { settingsSchema } from '@/lib/server/admin-schemas'
import { requireRecentAuth } from '@/lib/server/auth'
import { getStoreSettings, saveStoreSettings } from '@/lib/server/settings'
import { audit } from '@/lib/server/audit'
export const GET = route({ permission: 'settings.manage' }, async () => getStoreSettings())
export const PUT = route({ permission: 'settings.manage', body: settingsSchema }, async ({ body, user }) => {
    requireRecentAuth(user)
    const before = await getStoreSettings()
    const saved = await saveStoreSettings(body)
    const changed = Object.keys(body).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(body[k]))
    await audit({ actor: user, action: 'settings.update', entityType: 'settings', entityId: 'store', data: { changed, bankChanged: changed.some((k) => ['bankName', 'accountName', 'accountNumber'].includes(k)) } })
    revalidatePath('/', 'layout')
    return saved
})
