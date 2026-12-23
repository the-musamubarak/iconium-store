import Link from 'next/link'

export default function Logo({ href = '/', compact = false, className = '' }) {
    return (
        <Link href={href} aria-label="ICONIUM home" className={`relative inline-flex flex-col leading-none ${className}`}>
            <span className={`${compact ? 'text-2xl' : 'text-3xl sm:text-4xl'} font-semibold text-slate-700 tracking-tight`}>
                <span className="text-green-600">icon</span>ium<span className="text-green-600">.</span>
            </span>
            {!compact && <span className="text-[9px] sm:text-[10px] uppercase tracking-[0.18em] font-bold text-slate-500 mt-1">DeGreat Communication Company</span>}
        </Link>
    )
}
