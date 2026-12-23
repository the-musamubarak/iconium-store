import { route } from '@/lib/server/route'
import { badRequest } from '@/lib/server/errors'
import { uploadReceipt } from '@/lib/server/services/orders'
import { storeUpload } from '@/lib/server/storage'
import { rateLimit } from '@/lib/server/rate-limit'
import { clientInfo } from '@/lib/server/auth'

/** POST multipart/form-data: file, token, senderName (optional) */
export const POST = route({}, async ({ req, params }) => {
    const { ip } = await clientInfo()
    await rateLimit(`receipt:${ip}`, 10, 900)
    const form = await req.formData().catch(() => { throw badRequest('Upload must be multipart/form-data') })
    const file = form.get('file')
    const token = String(form.get('token') || '')
    const senderName = String(form.get('senderName') || '').slice(0, 120)
    return uploadReceipt({ number: params.number, token, file, senderName }, (f) => storeUpload(f, { folder: 'receipts', kind: 'receipt' }))
})
