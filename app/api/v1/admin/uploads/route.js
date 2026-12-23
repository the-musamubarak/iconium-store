import { route } from '@/lib/server/route'
import { badRequest } from '@/lib/server/errors'
import { storeUpload } from '@/lib/server/storage'

/** POST multipart: file (+ folder=products|brands|categories|expenses). Returns { url }. */
export const POST = route({ permission: 'products.view' }, async ({ req, user }) => {
    const canUpload = ['products.create', 'products.update', 'catalog.manage', 'expenses.manage'].some((p) => user.permissions.includes(p))
    if (!canUpload) throw badRequest('You do not have permission to upload files')
    const form = await req.formData()
    const folder = ['products', 'brands', 'categories', 'expenses'].includes(form.get('folder')) ? form.get('folder') : 'products'
    return storeUpload(form.get('file'), { folder, kind: folder === 'expenses' ? 'receipt' : 'image' })
})
