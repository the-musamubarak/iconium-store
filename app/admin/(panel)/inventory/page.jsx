import Link from 'next/link'
import Image from 'next/image'
import { Boxes, Banknote, Tag } from 'lucide-react'
import { PageHeader, Table, Td, Pagination, FilterBar, input, btn, Stat } from '@/components/admin/ui'
import { StockActions } from '@/components/admin/StockActions'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { listInventory } from '@/lib/server/services/inventory'
import { naira } from '@/lib/money'

export const metadata = { title: 'Inventory' }

export default async function InventoryPage({ searchParams }) {
    const user = await requireStaffPage('inventory.view')
    const sp = await searchParams
    const data = await listInventory({ q: sp.q, filter: sp.filter, page: Number(sp.page) || 1 })
    const fin = has(user, 'finance.view')
    const tabs = [['', 'All'], ['low', 'Low stock'], ['out', 'Out of stock'], ['reserved', 'Reserved'], ['damaged', 'Damaged']]
    return (
        <div>
            <PageHeader title="Inventory" subtitle="Stock on hand, reserved for unpaid/unfulfilled orders, and available to sell."
                actions={<Link href="/admin/inventory/movements" className={btn.ghost}>Stock movement history</Link>} />
            <div className="grid sm:grid-cols-3 gap-3 mb-6">
                <Stat icon={Boxes} label="Units on hand" value={data.units} />
                {fin && <Stat icon={Banknote} tone="amber" label="Inventory value at cost" value={naira(data.costValueKobo)} />}
                <Stat icon={Tag} tone="green" label="Inventory value at selling price" value={naira(data.retailValueKobo)} />
            </div>
            <div className="flex flex-wrap gap-1 mb-3">{tabs.map(([v, l]) => <Link key={v} href={`/admin/inventory${v ? `?filter=${v}` : ''}`} className={`px-3 py-1.5 rounded-full text-xs border ${(sp.filter || '') === v ? 'bg-slate-800 text-white border-slate-800' : 'bg-white border-slate-300 text-slate-600'}`}>{l}</Link>)}</div>
            <FilterBar action="/admin/inventory">{sp.filter && <input type="hidden" name="filter" value={sp.filter} />}<input name="q" defaultValue={sp.q} placeholder="Product, variant or SKU" className={`${input} w-64`} /></FilterBar>
            <Table head={['Item', 'SKU', 'Tracking', 'On hand', 'Reserved', 'Available', 'Damaged', ...(fin ? ['Avg cost'] : []), 'Price', '']} empty="No stock items match">
                {data.items.map((v) => {
                    const low = v.available <= v.low_stock_threshold
                    return (
                        <tr key={v.id} className="hover:bg-slate-50">
                            <Td><div className="flex items-center gap-3"><div className="relative size-10 bg-slate-100 rounded shrink-0">{v.image && <Image src={v.image} alt="" fill sizes="40px" className="object-contain p-1" />}</div><div><Link href={`/admin/products/${v.product_id}`} className="hover:underline">{v.product_name}</Link><p className="text-xs text-slate-500">{v.variant_name}</p></div></div></Td>
                            <Td className="font-mono text-xs">{v.sku}</Td>
                            <Td className="text-xs">{v.tracking === 'SERIALIZED' ? <Link href={`/admin/imei?variantId=${v.id}`} className="text-blue-700">IMEI</Link> : 'Qty'}</Td>
                            <Td>{v.on_hand}</Td><Td className="text-amber-700">{v.reserved || ''}</Td>
                            <Td><span className={`font-medium ${v.available <= 0 ? 'text-red-600' : low ? 'text-amber-700' : 'text-green-700'}`}>{v.available}</span></Td>
                            <Td className="text-red-600">{v.damaged || ''}</Td>
                            {fin && <Td className="text-slate-500">{naira(v.cost_kobo)}</Td>}
                            <Td>{naira(v.price_kobo)}</Td>
                            <Td className="text-right"><StockActions variant={JSON.parse(JSON.stringify(v))} canReceive={has(user, 'inventory.receive')} canAdjust={has(user, 'inventory.adjust')} showCost={fin} /></Td>
                        </tr>
                    )
                })}
            </Table>
            <Pagination page={data.page} pages={data.pages} basePath="/admin/inventory" params={{ q: sp.q, filter: sp.filter }} />
        </div>
    )
}
