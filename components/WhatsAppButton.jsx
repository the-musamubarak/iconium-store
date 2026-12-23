import { waLink } from '@/lib/site'

export default function WhatsAppButton({ number }) {
    if (!number) return null
    return (
        <a href={waLink(number, 'Hello ICONIUM, I have a question.')} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"
            className="fixed bottom-5 right-5 z-40 size-13 rounded-full bg-[#25D366] text-white shadow-lg grid place-items-center hover:scale-105 transition">
            <svg viewBox="0 0 32 32" width="28" height="28" fill="currentColor" aria-hidden="true"><path d="M16.04 3C9 3 3.3 8.7 3.3 15.73c0 2.25.6 4.45 1.72 6.38L3.2 29l7.08-1.85a12.7 12.7 0 0 0 5.75 1.4h.01c7.03 0 12.74-5.7 12.74-12.73C28.78 8.7 23.07 3 16.04 3Zm0 23.27h-.01c-1.9 0-3.77-.51-5.4-1.48l-.39-.23-4.2 1.1 1.12-4.1-.25-.42a10.5 10.5 0 0 1-1.62-5.6c0-5.83 4.75-10.57 10.6-10.57 5.84 0 10.58 4.74 10.58 10.58 0 5.84-4.75 10.72-10.43 10.72Zm5.8-7.93c-.32-.16-1.88-.93-2.17-1.03-.29-.11-.5-.16-.71.16-.21.32-.82 1.03-1 1.24-.19.21-.37.24-.69.08-.32-.16-1.34-.5-2.55-1.58-.94-.84-1.58-1.88-1.77-2.2-.18-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.1-.21.05-.4-.03-.56-.08-.16-.71-1.71-.98-2.35-.26-.62-.52-.53-.71-.54h-.61c-.21 0-.56.08-.85.4-.29.32-1.11 1.09-1.11 2.65s1.14 3.08 1.3 3.29c.16.21 2.24 3.43 5.44 4.81.76.33 1.35.52 1.81.67.76.24 1.45.21 2 .13.61-.09 1.88-.77 2.14-1.51.27-.74.27-1.38.19-1.51-.08-.13-.29-.21-.61-.37Z" /></svg>
        </a>
    )
}
