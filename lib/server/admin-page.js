import 'server-only'
import { redirect } from 'next/navigation'
import { getCurrentUser } from './auth'

/** For admin server components: require a signed-in staff user with the given permission(s). */
export async function requireStaffPage(permission) {
    const user = await getCurrentUser()
    if (!user) redirect('/admin/login')
    const perms = Array.isArray(permission) ? permission : permission ? [permission] : []
    if (perms.length && !perms.every((p) => user.permissions.includes(p))) redirect('/admin?denied=1')
    return user
}
export const has = (user, p) => user.permissions.includes(p)
