'use client'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BadgeCheck, ShoppingBag, Receipt, X } from 'lucide-react'
import { api } from '@/lib/client/api'

// Notification types that pop up on screen (with a sound) for staff.
export const POPUP_TYPES = {
    NEW_ORDER: { icon: ShoppingBag, ring: 'border-blue-500', iconCls: 'bg-blue-100 text-blue-700', label: 'New order' },
    PAID: { icon: BadgeCheck, ring: 'border-green-600', iconCls: 'bg-green-100 text-green-700', label: 'Order paid' },
    RECEIPT: { icon: Receipt, ring: 'border-amber-500', iconCls: 'bg-amber-100 text-amber-700', label: 'Receipt to check' },
}
const SEEN_KEY = 'icn.alerts.seen.v1'
const SOUND_KEY = 'icn.alerts.sound'
const POLL_VISIBLE_MS = 20_000
const POLL_HIDDEN_MS = 60_000

function loadSeen() {
    try { const v = JSON.parse(localStorage.getItem(SEEN_KEY) || 'null'); return Array.isArray(v) ? new Set(v) : null } catch { return null }
}
function saveSeen(set) {
    try { localStorage.setItem(SEEN_KEY, JSON.stringify([...set].slice(-300))) } catch {}
}

let audioCtx = null
function chime(type) {
    try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
        if (audioCtx.state === 'suspended') audioCtx.resume()
        const notes = type === 'PAID' ? [660, 880, 1175] : [880, 660]
        notes.forEach((f, i) => {
            const o = audioCtx.createOscillator(), g = audioCtx.createGain()
            o.type = 'sine'; o.frequency.value = f
            const t = audioCtx.currentTime + i * 0.16
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
            o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + 0.32)
        })
    } catch { /* audio not available */ }
}

/**
 * Polls staff notifications. Returns the bell data plus helpers, and pops up a card (and plays a chime,
 * and shows a desktop notification if allowed) for each NEW notification of a POPUP_TYPES type.
 */
export function useStaffNotifications() {
    const [data, setData] = useState({ items: [], unread: 0 })
    const [popups, setPopups] = useState([])
    const [sound, setSound] = useState(true)
    const [desktop, setDesktop] = useState('default')
    const seen = useRef(null)
    const soundRef = useRef(true)

    useEffect(() => {
        const s = localStorage.getItem(SOUND_KEY) !== 'off'; setSound(s); soundRef.current = s
        if (typeof Notification !== 'undefined') setDesktop(Notification.permission)
    }, [])

    const load = useCallback(async () => {
        let d
        try { d = await api('admin/notifications') } catch { return }
        setData(d)
        const firstRun = seen.current === null
        if (firstRun) seen.current = loadSeen()
        if (seen.current === null) { // very first visit on this browser: don't pop up old notifications
            seen.current = new Set(d.items.map((n) => n.id)); saveSeen(seen.current); return
        }
        const fresh = d.items.filter((n) => !seen.current.has(n.id) && !n.is_read && POPUP_TYPES[n.type]
            && Date.now() - new Date(n.created_at).getTime() < 6 * 3600e3)
        d.items.forEach((n) => seen.current.add(n.id)); saveSeen(seen.current)
        if (!fresh.length) return
        setPopups((p) => [...fresh.reverse(), ...p].slice(0, 4))
        if (soundRef.current) chime(fresh.some((n) => n.type === 'PAID') ? 'PAID' : fresh[0].type)
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
            fresh.slice(0, 3).forEach((n) => {
                try {
                    const dn = new Notification(n.title, { body: n.body || '', tag: n.id, icon: '/icon.png' })
                    dn.onclick = () => { window.focus(); if (n.link) location.href = n.link; dn.close() }
                } catch {}
            })
        }
    }, [])

    useEffect(() => {
        let t
        const tick = async () => { await load(); t = setTimeout(tick, document.visibilityState === 'visible' ? POLL_VISIBLE_MS : POLL_HIDDEN_MS) }
        tick()
        const onVis = () => { if (document.visibilityState === 'visible') { clearTimeout(t); tick() } }
        document.addEventListener('visibilitychange', onVis)
        return () => { clearTimeout(t); document.removeEventListener('visibilitychange', onVis) }
    }, [load])

    const markRead = useCallback(async (ids) => {
        if (!ids.length) return
        await api('admin/notifications/read', { method: 'POST', body: { ids } }).catch(() => {})
        load()
    }, [load])
    const dismiss = (id) => setPopups((p) => p.filter((n) => n.id !== id))
    const toggleSound = () => { const v = !soundRef.current; soundRef.current = v; setSound(v); localStorage.setItem(SOUND_KEY, v ? 'on' : 'off'); if (v) chime('PAID') }
    const enableDesktop = async () => {
        if (typeof Notification === 'undefined') return
        const r = await Notification.requestPermission(); setDesktop(r)
    }
    return { data, load, markRead, popups, dismiss, sound, toggleSound, desktop, enableDesktop }
}

export function AlertPopups({ popups, dismiss, markRead }) {
    if (!popups.length) return null
    return (
        <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-3 w-[calc(100vw-2rem)] max-w-sm print:hidden" role="region" aria-live="assertive" aria-label="New order alerts">
            {popups.map((n) => {
                const t = POPUP_TYPES[n.type]
                return (
                    <div key={n.id} className={`bg-white rounded-xl shadow-2xl border-l-4 ${t.ring} p-4 flex gap-3 animate-[icnPop_.25s_ease-out]`}>
                        <span className={`size-10 rounded-full grid place-items-center shrink-0 ${t.iconCls}`}><t.icon size={20} /></span>
                        <div className="flex-1 min-w-0">
                            <p className="text-[11px] uppercase tracking-wide text-slate-400">{t.label}</p>
                            <p className="font-semibold text-slate-800 text-sm">{n.title}</p>
                            {n.body && <p className="text-xs text-slate-600 mt-0.5">{n.body}</p>}
                            {n.link && <Link href={n.link} onClick={() => { dismiss(n.id); markRead([n.id]) }} className="inline-block mt-2 text-xs font-medium bg-slate-800 text-white px-3 py-1.5 rounded-full">Open order</Link>}
                        </div>
                        <button onClick={() => dismiss(n.id)} className="self-start text-slate-400 hover:text-slate-700" aria-label="Dismiss"><X size={16} /></button>
                    </div>
                )
            })}
        </div>
    )
}
