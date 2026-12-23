import fs from 'node:fs/promises'
import path from 'node:path'
import { uploadRoot } from '@/lib/server/storage'

const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' }

/** Serves locally stored uploads (cPanel/VPS hosting). On Vercel, files live in Vercel Blob instead. */
export async function GET(_req, { params }) {
    const parts = (await params).path || []
    if (!parts.length || parts.some((p) => !/^[A-Za-z0-9._-]+$/.test(p) || p.startsWith('.'))) return new Response('Not found', { status: 404 })
    const root = uploadRoot()
    const file = path.resolve(root, ...parts)
    if (!file.startsWith(root + path.sep)) return new Response('Not found', { status: 404 })
    const type = TYPES[path.extname(file).slice(1).toLowerCase()]
    if (!type) return new Response('Not found', { status: 404 })
    try {
        const buf = await fs.readFile(file)
        return new Response(buf, { headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline' } })
    } catch { return new Response('Not found', { status: 404 }) }
}
