'use client'
// Small fetch wrapper for our JSON API. Throws ApiError with server message/code.
export class ApiError extends Error {
    constructor(message, code, status, details) { super(message); this.code = code; this.status = status; this.details = details }
}

export async function api(path, { method = 'GET', body, headers = {}, form, retryReauth = true } = {}) {
    const init = { method, headers: { ...headers }, credentials: 'same-origin' }
    if (form) init.body = form
    else if (body !== undefined) { init.body = JSON.stringify(body); init.headers['content-type'] = 'application/json' }
    const res = await fetch(path.startsWith('/') ? path : `/api/v1/${path}`, init)
    let json = null
    try { json = await res.json() } catch { /* non-JSON */ }
    if (!res.ok || json?.success === false) {
        const err = json?.error || {}
        if (err.code === 'REAUTH_REQUIRED' && retryReauth && typeof window !== 'undefined') {
            const ok = await requestReauth()
            if (ok) return api(path, { method, body, headers, form, retryReauth: false })
        }
        if (err.code === 'UNAUTHORIZED' && typeof window !== 'undefined' && location.pathname.startsWith('/admin')) {
            location.href = `/admin/login?next=${encodeURIComponent(location.pathname)}`
        }
        throw new ApiError(err.message || `Request failed (${res.status})`, err.code, res.status, err.details)
    }
    return json?.data
}

/** Ask the admin shell to show the "confirm your password" dialog. Resolves true when confirmed. */
export function requestReauth() {
    return new Promise((resolve) => window.dispatchEvent(new CustomEvent('icn:reauth', { detail: { resolve } })))
}
