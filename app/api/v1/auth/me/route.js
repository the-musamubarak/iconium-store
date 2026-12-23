import { route } from '@/lib/server/route'
import { unauthorized } from '@/lib/server/errors'
import { getCurrentUser } from '@/lib/server/auth'
export const GET = route({}, async () => {
    const u = await getCurrentUser()
    if (!u) throw unauthorized()
    return { id: u.id, name: u.name, email: u.email, role: u.roleKey, roleName: u.roleName, permissions: u.permissions, mustChangePassword: u.mustChangePassword }
})
