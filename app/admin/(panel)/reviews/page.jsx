import Link from 'next/link'
import { Star } from 'lucide-react'
import { PageHeader, Table, Td, Badge, fmtDate } from '@/components/admin/ui'
import { ActionButton } from '@/components/admin/client'
import { requireStaffPage } from '@/lib/server/admin-page'
import { listReviews } from '@/lib/server/services/admin'

export const metadata = { title: 'Reviews' }
export default async function ReviewsPage({ searchParams }) {
    await requireStaffPage('reviews.manage')
    const sp = await searchParams
    const status = sp.status ?? 'PENDING'
    const rows = await listReviews({ status: status || undefined })
    return (
        <div>
            <PageHeader title="Reviews" subtitle="Only approved reviews appear on the store and in search results. Reviews come from verified orders." />
            <div className="flex gap-1 mb-4">{[['PENDING', 'Pending'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected'], ['', 'All']].map(([v, l]) => <Link key={v} href={`/admin/reviews?status=${v}`} className={`px-3 py-1.5 rounded-full text-xs border ${status === v ? 'bg-slate-800 text-white border-slate-800' : 'bg-white border-slate-300'}`}>{l}</Link>)}</div>
            <Table head={['Product', 'Rating', 'Review', 'Customer', 'Status', '']} empty="No reviews here">
                {rows.map((r) => (
                    <tr key={r.id}><Td><Link href={`/p/${r.slug}`} target="_blank" className="hover:underline">{r.product_name}</Link></Td><Td><span className="flex">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={13} className={i < r.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}</span></Td>
                        <Td className="max-w-md">{r.title && <b className="block">{r.title}</b>}<span className="text-slate-600">{r.body}</span></Td><Td className="text-xs">{r.customer_name}<span className="block text-slate-500">{r.order_number} · {fmtDate(r.created_at)}</span></Td><Td><Badge value={r.status} /></Td>
                        <Td className="text-right whitespace-nowrap">{r.status !== 'APPROVED' && <ActionButton path={`admin/reviews/${r.id}`} method="PATCH" body={{ status: 'APPROVED' }} className="text-xs text-green-700 mr-3" success="Approved">Approve</ActionButton>}{r.status !== 'REJECTED' && <ActionButton path={`admin/reviews/${r.id}`} method="PATCH" body={{ status: 'REJECTED' }} className="text-xs text-red-600" success="Rejected">Reject</ActionButton>}</Td></tr>
                ))}
            </Table>
        </div>
    )
}
