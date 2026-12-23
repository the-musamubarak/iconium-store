'use client'
// Thin progress bar at the top of the page: appears the moment an internal link is clicked
// (or a search is submitted) and finishes when the new page has arrived.
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

export function startNavProgress() {
    window.dispatchEvent(new Event('icn:navstart'))
}

export default function NavProgress() {
    const pathname = usePathname()
    const params = useSearchParams()
    const [state, setState] = useState('idle') // idle | loading | done
    const timer = useRef(null)

    useEffect(() => {
        const start = () => { clearTimeout(timer.current); setState('loading') }
        const onClick = (e) => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            const a = e.target.closest?.('a[href]')
            if (!a || a.target === '_blank' || a.hasAttribute('download')) return
            const url = new URL(a.href, location.href)
            if (url.origin !== location.origin) return
            if (url.pathname === location.pathname && url.search === location.search) return
            start()
        }
        document.addEventListener('click', onClick, true)
        window.addEventListener('icn:navstart', start)
        return () => { document.removeEventListener('click', onClick, true); window.removeEventListener('icn:navstart', start) }
    }, [])

    // New URL rendered → finish the bar.
    useEffect(() => {
        setState((s) => (s === 'loading' ? 'done' : s))
        timer.current = setTimeout(() => setState('idle'), 350)
        return () => clearTimeout(timer.current)
    }, [pathname, params])

    if (state === 'idle') return null
    return (
        <div className="fixed top-0 inset-x-0 z-[60] h-0.5 pointer-events-none" aria-hidden="true">
            <div className={`h-full bg-green-600 shadow-[0_0_6px_rgba(22,163,74,.6)] ${state === 'loading' ? 'animate-[icnNav_8s_cubic-bezier(.1,.6,.2,1)_forwards]' : 'w-full opacity-0 transition-opacity duration-300'}`} />
        </div>
    )
}
