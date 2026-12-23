import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import JsonLd from './JsonLd'
import { absUrl } from '@/lib/site'

export default function Breadcrumbs({ items }) {
    return (
        <>
            <JsonLd data={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.href ? absUrl(it.href) : undefined })) }} />
            <nav aria-label="Breadcrumb" className="text-xs text-slate-500 mt-6 flex flex-wrap items-center gap-1">
                {items.map((it, i) => (
                    <span key={i} className="flex items-center gap-1">
                        {i > 0 && <ChevronRight size={12} />}
                        {it.href && i < items.length - 1 ? <Link href={it.href} className="hover:text-slate-800">{it.name}</Link> : <span className="text-slate-700">{it.name}</span>}
                    </span>
                ))}
            </nav>
        </>
    )
}
