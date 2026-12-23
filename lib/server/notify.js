import 'server-only'
import { db, schema } from './db'

/** In-app notification for staff who hold `permission` (shown in the admin bell). */
export async function notifyStaff({ type, title, body, link, permission = 'orders.view' }, tx = db) {
    await tx.insert(schema.notifications).values({ type, title, body, link, permission })
}

/**
 * Send an email if SMTP is configured; otherwise log it as SKIPPED_NO_PROVIDER.
 * Never throws — email problems must not break orders.
 */
export async function sendEmail({ to, subject, text, html, template }) {
    if (!to) return { status: 'SKIPPED_NO_RECIPIENT' }
    let status = 'SKIPPED_NO_PROVIDER', error = null
    if (process.env.SMTP_HOST) {
        try {
            const nodemailer = (await import('nodemailer')).default
            const transport = nodemailer.createTransport({
                host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
                secure: Number(process.env.SMTP_PORT) === 465,
                auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
            })
            await transport.sendMail({ from: process.env.EMAIL_FROM || process.env.SMTP_USER, to, subject, text, html })
            status = 'SENT'
        } catch (e) { status = 'FAILED'; error = String(e?.message || e).slice(0, 500) }
    }
    try { await db.insert(schema.emailLog).values({ to, subject, template, status, error }) } catch {}
    return { status, error }
}
