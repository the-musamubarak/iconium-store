import 'server-only'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { badRequest } from './errors'

const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const RECEIPT_TYPES = { ...IMAGE_TYPES, 'application/pdf': 'pdf' }
/** Local upload folder (outside /public so files added after build are still served, via app/uploads/[...path]). */
export const uploadRoot = () => path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'storage/uploads')
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024 // stays under Vercel's 4.5 MB request limit

// Verify actual file signature (magic bytes), never trust the browser-provided type alone.
function sniff(buf) {
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
    if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
    if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp'
    if (buf.slice(0, 5).toString() === '%PDF-') return 'application/pdf'
    return null
}

/**
 * Store an uploaded File. Uses Vercel Blob when BLOB_READ_WRITE_TOKEN is set (required on Vercel),
 * otherwise writes to ./public/uploads (for local dev and cPanel/VPS hosting such as NairaHost).
 */
export async function storeUpload(file, { folder, kind = 'image' }) {
    if (!file || typeof file.arrayBuffer !== 'function') throw badRequest('No file uploaded')
    if (file.size > MAX_UPLOAD_BYTES) throw badRequest('File is too large (max 4 MB)')
    const buf = Buffer.from(await file.arrayBuffer())
    const type = sniff(buf)
    const allowed = kind === 'receipt' ? RECEIPT_TYPES : IMAGE_TYPES
    if (!type || !allowed[type]) throw badRequest(kind === 'receipt' ? 'Upload a JPG, PNG, WEBP image or a PDF' : 'Upload a JPG, PNG or WEBP image')
    const name = `${folder}/${new Date().toISOString().slice(0, 7)}/${crypto.randomBytes(12).toString('hex')}.${allowed[type]}`

    if (process.env.BLOB_READ_WRITE_TOKEN) {
        const { put } = await import('@vercel/blob')
        const blob = await put(name, buf, { access: 'public', contentType: type, addRandomSuffix: false })
        return { url: blob.url, mimeType: type, sizeBytes: buf.length }
    }
    if (process.env.VERCEL) throw badRequest('File storage is not configured. Connect Vercel Blob (BLOB_READ_WRITE_TOKEN).')
    const root = uploadRoot()
    await fs.mkdir(path.join(root, path.dirname(name)), { recursive: true })
    await fs.writeFile(path.join(root, name), buf)
    return { url: `/uploads/${name}`, mimeType: type, sizeBytes: buf.length }
}
