'use client'
import Image from 'next/image'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { ArrowLeft, ArrowRight, Plus, Trash2, Upload, Star } from 'lucide-react'
import { api } from '@/lib/client/api'
import { naira, toKobo, toNaira } from '@/lib/money'
import { Card, btn, input, cx } from './ui'
import { suggestSku } from '@/lib/sku'

const ATTRS = {
    PHONE: [['ram', 'RAM'], ['storage', 'Storage'], ['colour', 'Colour'], ['condition', 'Condition'], ['network', 'Network']],
    ACCESSORY: [['colour', 'Colour'], ['size', 'Size'], ['type', 'Type'], ['compatibility', 'Compatibility']],
    OTHER: [['colour', 'Colour'], ['size', 'Size'], ['storage', 'Storage']],
}
const blankVariant = (type) => ({ sku: '', name: '', attributes: {}, price: '', compareAt: '', cost: '', tracking: type === 'PHONE' ? 'SERIALIZED' : 'QUANTITY', lowStockThreshold: type === 'PHONE' ? 1 : 3, isActive: true })

export default function ProductForm({ product, categories, brands, showCost, readOnly = false, canArchive }) {
    const router = useRouter()
    const isNew = !product
    const [p, setP] = useState(() => ({
        name: product?.name || '', slug: product?.slug || '', type: product?.type || 'PHONE', brandId: product?.brandId || '', categoryId: product?.categoryId || '',
        shortDescription: product?.shortDescription || '', description: product?.description || '', warrantyMonths: product?.warrantyMonths ?? 12, warrantyText: product?.warrantyText || '',
        status: product?.status || 'DRAFT', isFeatured: !!product?.isFeatured, isNewArrival: product?.isNewArrival ?? true, isOfficialStore: product?.isOfficialStore ?? true,
        seoTitle: product?.seoTitle || '', seoDescription: product?.seoDescription || '', specs: product?.specs || [],
        images: (product?.images || []).map((i) => ({ url: i.url, alt: i.alt || '' })),
        variants: product?.variants?.length ? product.variants.map((v) => ({ id: v.id, sku: v.sku, name: v.name, attributes: v.attributes || {}, price: String(toNaira(v.priceKobo)), compareAt: v.compareAtKobo ? String(toNaira(v.compareAtKobo)) : '', cost: v.costKobo != null ? String(toNaira(v.costKobo)) : '', tracking: v.tracking, lowStockThreshold: v.lowStockThreshold, isActive: v.isActive, onHand: v.onHand, reserved: v.reserved })) : [blankVariant('PHONE')],
    }))
    const [busy, setBusy] = useState(false)
    const [uploading, setUploading] = useState(false)
    const set = (k, v) => setP((x) => ({ ...x, [k]: v }))
    const setVariant = (i, patch) => setP((x) => ({ ...x, variants: x.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)) }))
    const moveImage = (i, d) => setP((x) => { const a = [...x.images]; const j = i + d; if (j < 0 || j >= a.length) return x; [a[i], a[j]] = [a[j], a[i]]; return { ...x, images: a } })

    const upload = async (files) => {
        setUploading(true)
        for (const f of files) {
            try { const form = new FormData(); form.append('file', f); form.append('folder', 'products'); const r = await api('admin/uploads', { method: 'POST', form }); setP((x) => ({ ...x, images: [...x.images, { url: r.url, alt: '' }] })) }
            catch (e) { toast.error(`${f.name}: ${e.message}`) }
        }
        setUploading(false)
    }
    const autoName = (v) => Object.values(v.attributes).filter(Boolean).join(' • ')
    const save = async (e, statusOverride) => {
        e?.preventDefault()
        setBusy(true)
        try {
            const body = {
                ...p, status: statusOverride || p.status, slug: p.slug || undefined, brandId: p.brandId || null, categoryId: p.categoryId || null, warrantyMonths: Number(p.warrantyMonths) || 0,
                specs: p.specs.filter((s) => s.label && s.value),
                variants: p.variants.map((v) => ({
                    id: v.id, sku: v.sku.trim(), name: v.name.trim() || autoName(v) || 'Standard', attributes: Object.fromEntries(Object.entries(v.attributes).filter(([, val]) => val)),
                    priceKobo: toKobo(v.price), compareAtKobo: v.compareAt ? toKobo(v.compareAt) : null, costKobo: showCost && v.cost ? toKobo(v.cost) : null,
                    tracking: v.tracking, lowStockThreshold: Number(v.lowStockThreshold) || 0, isActive: v.isActive,
                })),
            }
            const r = await api(isNew ? 'admin/products' : `admin/products/${product.id}`, { method: isNew ? 'POST' : 'PUT', body })
            toast.success('Product saved')
            if (isNew) router.push(`/admin/products/${r.id}`); else router.refresh()
        } catch (err) { toast.error(err.message) } finally { setBusy(false) }
    }

    return (
        <form onSubmit={save} className="grid xl:grid-cols-[1fr_340px] gap-6 items-start">
            <fieldset disabled={readOnly} className="space-y-6 min-w-0">
                <Card title="Basic information">
                    <div className="grid sm:grid-cols-2 gap-4">
                        <label className="text-sm sm:col-span-2">Product name *<input className={`${input} mt-1`} value={p.name} onChange={(e) => set('name', e.target.value)} required placeholder="e.g. Samsung Galaxy A15" /></label>
                        <label className="text-sm">Product type<select className={`${input} mt-1`} value={p.type} onChange={(e) => set('type', e.target.value)}><option value="PHONE">Phone (track by IMEI)</option><option value="ACCESSORY">Accessory</option><option value="OTHER">Other gadget</option></select></label>
                        <label className="text-sm">URL slug<input className={`${input} mt-1`} value={p.slug} onChange={(e) => set('slug', e.target.value)} placeholder="auto from name" /></label>
                        <label className="text-sm">Brand<select className={`${input} mt-1`} value={p.brandId} onChange={(e) => set('brandId', e.target.value)}><option value="">—</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
                        <label className="text-sm">Category<select className={`${input} mt-1`} value={p.categoryId} onChange={(e) => set('categoryId', e.target.value)}><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
                        <label className="text-sm sm:col-span-2">Short description (shown near price)<input className={`${input} mt-1`} value={p.shortDescription} onChange={(e) => set('shortDescription', e.target.value)} maxLength={300} /></label>
                        <label className="text-sm sm:col-span-2">Full description<textarea className={`${input} mt-1`} rows={6} value={p.description} onChange={(e) => set('description', e.target.value)} /></label>
                    </div>
                </Card>

                <Card title={`Images (${p.images.length}/12)`} actions={<label className={cx(btn.ghost, 'cursor-pointer !py-1.5')}><Upload size={15} /> {uploading ? 'Uploading…' : 'Upload'}<input type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload([...e.target.files])} /></label>}>
                    {p.images.length ? (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {p.images.map((im, i) => (
                                <div key={im.url + i} className="border border-slate-200 rounded-lg overflow-hidden">
                                    <div className="relative aspect-square bg-slate-50"><Image src={im.url} alt="" fill sizes="160px" className="object-contain p-2" />{i === 0 && <span className="absolute top-1 left-1 text-[10px] bg-slate-800 text-white px-1.5 py-0.5 rounded flex items-center gap-1"><Star size={10} /> Main</span>}</div>
                                    <div className="flex items-center justify-between px-2 py-1.5">
                                        <div className="flex gap-1"><button type="button" onClick={() => moveImage(i, -1)} aria-label="Move left" className="p-1 hover:bg-slate-100 rounded"><ArrowLeft size={14} /></button><button type="button" onClick={() => moveImage(i, 1)} aria-label="Move right" className="p-1 hover:bg-slate-100 rounded"><ArrowRight size={14} /></button></div>
                                        <button type="button" onClick={() => set('images', p.images.filter((_, j) => j !== i))} className="p-1 text-red-500 hover:bg-red-50 rounded" aria-label="Remove image"><Trash2 size={14} /></button>
                                    </div>
                                    <input value={im.alt} onChange={(e) => set('images', p.images.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} placeholder="Alt text (SEO)" className="w-full text-xs border-t border-slate-200 px-2 py-1.5 outline-none" />
                                </div>
                            ))}
                        </div>
                    ) : <p className="text-sm text-slate-400">Upload clear photos on a white background (JPG/PNG/WEBP, max 4 MB). The first image is the main image.</p>}
                </Card>

                <Card title="Variants, prices & SKUs" actions={<button type="button" onClick={() => set('variants', [...p.variants, blankVariant(p.type)])} className={cx(btn.ghost, '!py-1.5')}><Plus size={15} /> Add variant</button>}>
                    <div className="space-y-4">
                        {p.variants.map((v, i) => (
                            <div key={v.id || i} className={cx('border rounded-lg p-4 space-y-3', v.isActive ? 'border-slate-200' : 'border-dashed border-slate-300 opacity-70')}>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-sm font-medium">Variant {i + 1}{v.id && <span className="text-xs text-slate-500 font-normal"> · {v.onHand} in stock{v.reserved ? `, ${v.reserved} reserved` : ''}</span>}</p>
                                    <div className="flex items-center gap-3 text-xs">
                                        <label className="flex items-center gap-1"><input type="checkbox" checked={v.isActive} onChange={(e) => setVariant(i, { isActive: e.target.checked })} /> Active</label>
                                        {!v.id && p.variants.length > 1 && <button type="button" onClick={() => set('variants', p.variants.filter((_, j) => j !== i))} className="text-red-600">Remove</button>}
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                                    {ATTRS[p.type].map(([k, l]) => <label key={k} className="text-xs text-slate-600">{l}<input className={`${input} mt-1`} value={v.attributes[k] || ''} onChange={(e) => setVariant(i, { attributes: { ...v.attributes, [k]: e.target.value } })} /></label>)}
                                </div>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                    <label className="text-xs text-slate-600">SKU {!v.id && <span className="text-slate-400">(auto if blank)</span>}<input className={`${input} mt-1 font-mono uppercase placeholder:normal-case`} value={v.sku} onChange={(e) => setVariant(i, { sku: e.target.value })} required={!!v.id}
                                        placeholder={suggestSku({ productName: p.name, brandName: brands.find((b) => b.id === p.brandId)?.name, attributes: v.attributes })} title="Leave blank and a SKU is created from the brand, model and options when you save" /></label>
                                    <label className="text-xs text-slate-600 col-span-1 md:col-span-3">Display name<input className={`${input} mt-1`} value={v.name} onChange={(e) => setVariant(i, { name: e.target.value })} placeholder={autoName(v) || 'e.g. 128GB • Black'} /></label>
                                    <label className="text-xs text-slate-600">Selling price (₦) *<input type="number" step="0.01" min="0" className={`${input} mt-1`} value={v.price} onChange={(e) => setVariant(i, { price: e.target.value })} required /></label>
                                    <label className="text-xs text-slate-600">Old price (₦)<input type="number" step="0.01" min="0" className={`${input} mt-1`} value={v.compareAt} onChange={(e) => setVariant(i, { compareAt: e.target.value })} placeholder="for discount badge" /></label>
                                    {showCost && <label className="text-xs text-slate-600">{v.id ? 'Avg cost (₦)' : 'Cost price (₦)'}<input type="number" step="0.01" min="0" className={`${input} mt-1`} value={v.cost} onChange={(e) => setVariant(i, { cost: e.target.value })} readOnly={!!v.id} title={v.id ? 'Updated automatically when stock is received' : ''} /></label>}
                                    <label className="text-xs text-slate-600">Low-stock alert at<input type="number" min="0" className={`${input} mt-1`} value={v.lowStockThreshold} onChange={(e) => setVariant(i, { lowStockThreshold: e.target.value })} /></label>
                                    <label className="text-xs text-slate-600">Stock tracking<select className={`${input} mt-1`} value={v.tracking} onChange={(e) => setVariant(i, { tracking: e.target.value })} disabled={!!v.id && (v.onHand > 0 || v.reserved > 0)}><option value="SERIALIZED">Per unit (IMEI/serial)</option><option value="QUANTITY">By quantity</option></select></label>
                                </div>
                                {v.price && v.compareAt && Number(v.compareAt) > Number(v.price) && <p className="text-xs text-green-700">Shows as {Math.round((1 - Number(v.price) / Number(v.compareAt)) * 100)}% off</p>}
                                {showCost && v.price && v.cost && <p className="text-xs text-slate-500">Margin: {naira(toKobo(v.price) - toKobo(v.cost))} ({Math.round((1 - Number(v.cost) / Number(v.price)) * 100)}%)</p>}
                            </div>
                        ))}
                    </div>
                </Card>

                <Card title="Specifications" actions={<button type="button" onClick={() => set('specs', [...p.specs, { label: '', value: '' }])} className={cx(btn.ghost, '!py-1.5')}><Plus size={15} /> Add</button>}>
                    {p.specs.length ? p.specs.map((s, i) => (
                        <div key={i} className="flex gap-2 mb-2">
                            <input className={`${input} w-48`} value={s.label} onChange={(e) => set('specs', p.specs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="Display" />
                            <input className={input} value={s.value} onChange={(e) => set('specs', p.specs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} placeholder='6.5" AMOLED, 90Hz' />
                            <button type="button" onClick={() => set('specs', p.specs.filter((_, j) => j !== i))} className="p-2 text-red-500" aria-label="Remove"><Trash2 size={15} /></button>
                        </div>
                    )) : <p className="text-sm text-slate-400">Add display, processor, camera, battery and similar details.</p>}
                </Card>
            </fieldset>

            <div className="space-y-6 xl:sticky xl:top-20">
                <Card title="Publishing">
                    <fieldset disabled={readOnly} className="space-y-3 text-sm min-w-0">
                        <label className="block">Status<select className={`${input} mt-1`} value={p.status} onChange={(e) => set('status', e.target.value)}><option value="DRAFT">Draft (hidden)</option><option value="PUBLISHED">Published (on store)</option>{canArchive && <option value="ARCHIVED">Archived</option>}</select></label>
                        {[['isFeatured', 'Featured product'], ['isNewArrival', 'New arrival'], ['isOfficialStore', 'Show "Official Store" badge']].map(([k, l]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={p[k]} onChange={(e) => set(k, e.target.checked)} className="accent-slate-800" /> {l}</label>)}
                        {!readOnly && <div className="flex gap-2 pt-2">
                            <button disabled={busy} className={`${btn.primary} flex-1`}>{busy ? 'Saving…' : 'Save'}</button>
                            {p.status !== 'PUBLISHED' && <button type="button" disabled={busy} onClick={(e) => save(e, 'PUBLISHED')} className={`${btn.green} flex-1`}>Save & publish</button>}
                        </div>}
                    </fieldset>
                </Card>
                <Card title="Warranty">
                    <fieldset disabled={readOnly} className="space-y-3 text-sm min-w-0">
                        <label className="block">Months<input type="number" min="0" max="120" className={`${input} mt-1`} value={p.warrantyMonths} onChange={(e) => set('warrantyMonths', e.target.value)} /></label>
                        <label className="block">Warranty text<input className={`${input} mt-1`} value={p.warrantyText} onChange={(e) => set('warrantyText', e.target.value)} placeholder="12-month ICONIUM warranty" /></label>
                    </fieldset>
                </Card>
                <Card title="Search engine (SEO)">
                    <fieldset disabled={readOnly} className="space-y-3 text-sm min-w-0">
                        <label className="block">SEO title <span className="text-xs text-slate-400">({p.seoTitle.length}/70)</span><input className={`${input} mt-1`} maxLength={70} value={p.seoTitle} onChange={(e) => set('seoTitle', e.target.value)} placeholder={`${p.name || 'Product'} Price in Nigeria`} /></label>
                        <label className="block">Meta description <span className="text-xs text-slate-400">({p.seoDescription.length}/170)</span><textarea rows={3} className={`${input} mt-1`} maxLength={170} value={p.seoDescription} onChange={(e) => set('seoDescription', e.target.value)} placeholder="Generated automatically if left empty" /></label>
                        <div className="text-xs border border-slate-200 rounded p-2 bg-slate-50"><p className="text-blue-800 truncate">{p.seoTitle || `${p.name || 'Product'} Price in Nigeria`} | ICONIUM</p><p className="text-green-700 truncate">/p/{p.slug || 'auto-slug'}</p><p className="text-slate-600 line-clamp-2">{p.seoDescription || p.shortDescription}</p></div>
                    </fieldset>
                </Card>
            </div>
        </form>
    )
}
