import 'server-only'
import { NextResponse } from 'next/server'
import { ZodError } from 'zod'

export class AppError extends Error {
    constructor(code, message, status = 400, details) {
        super(message)
        this.code = code
        this.status = status
        this.details = details
    }
}
export const notFound = (what = 'Resource') => new AppError('NOT_FOUND', `${what} not found`, 404)
export const forbidden = (msg = 'You do not have permission to do this') => new AppError('FORBIDDEN', msg, 403)
export const unauthorized = (msg = 'Please sign in') => new AppError('UNAUTHORIZED', msg, 401)
export const badRequest = (msg, details) => new AppError('BAD_REQUEST', msg, 400, details)
export const conflict = (msg, details) => new AppError('CONFLICT', msg, 409, details)

export function ok(data, meta, init) {
    return NextResponse.json({ success: true, data, ...(meta ? { meta } : {}) }, init)
}

export function toErrorResponse(err) {
    if (err instanceof ZodError) {
        const details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        return NextResponse.json({ success: false, error: { code: 'VALIDATION_ERROR', message: details[0]?.message ? `${details[0].path ? details[0].path + ': ' : ''}${details[0].message}` : 'Invalid input', details } }, { status: 422 })
    }
    if (err instanceof AppError) {
        return NextResponse.json({ success: false, error: { code: err.code, message: err.message, details: err.details } }, { status: err.status })
    }
    // Postgres unique violation / check violation
    if (err?.code === '23505' || err?.cause?.code === '23505') {
        const detail = err.detail || err.cause?.detail || ''
        return NextResponse.json({ success: false, error: { code: 'DUPLICATE', message: `Already exists${detail ? ': ' + detail.replace(/^Key /, '') : ''}` } }, { status: 409 })
    }
    if (err?.code === '23514' || err?.cause?.code === '23514') {
        return NextResponse.json({ success: false, error: { code: 'CONSTRAINT', message: 'This change would break a business rule (e.g. negative stock).' } }, { status: 409 })
    }
    console.error('[api] unhandled error', err)
    return NextResponse.json({ success: false, error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' } }, { status: 500 })
}
