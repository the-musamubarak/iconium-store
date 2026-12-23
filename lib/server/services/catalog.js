import 'server-only'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import { db, schema } from '../db'
import { audit } from '../audit'
import { badRequest, notFound } from '../errors'
import { slugify } from '@/lib/ng'
import { discountPercent } from '@/lib/money'
import { suggestSku } from '@/lib/sku'
import { unstable_cache } from 'next/cache'

const { products, productVariants: pv, productImages, brands, categories, reviews } = schema

// ------------------------------------------------------------------ public catalogue

const SORTS = {
    newest: sql`published_at desc nulls last, created_at desc`,
    price_asc: sql`price_kobo asc`,
    price_desc: sql`price_kobo desc`,
    popular: sql`sold_qty desc, published_at desc nulls last`,
    rating: sql`rating_avg desc nulls last, review_count desc`,
    discount: sql`discount_ratio desc nulls last`,
}

/** Listing used by the shop, category, brand and home pages. Returns card-ready rows. */
export async function listProducts({ q, category, brand, min, max, sort = 'newest', page = 1, perPage = 24, inStock, featured, newArrival, excludeId } = {}) {
    perPage = Math.min(Math.max(Number(perPage) || 24, 1), 60)
    page = Math.max(Number(page) || 1, 1)
    const where = [sql`p.status = 'PUBLISHED'`]
    if (q) {
        const like = `%${String(q).trim().slice(0, 80).replace(/[%_\\]/g, (m) => '\\' + m)}%`
        where.push(sql`(p.name ilike ${like} or b.name ilike ${like} or c.name ilike ${like} or exists (select 1 from product_variants v2 where v2.product_id = p.id and (v2.sku ilike ${like} or v2.name ilike ${like})))`)
    }
    if (category) where.push(sql`(c.slug = ${category} or c.parent_id = (select id from categories where slug = ${category}))`)
    if (brand) where.push(sql`b.slug = ${brand}`)
    if (featured) where.push(sql`p.is_featured`)
    if (newArrival) where.push(sql`p.is_new_arrival`)
    if (excludeId) where.push(sql`p.id <> ${excludeId}`)
    const having = []
    if (min) having.push(sql`price_kobo >= ${Math.round(Number(min) * 100)}`)
    if (max) having.push(sql`price_kobo <= ${Math.round(Number(max) * 100)}`)
    if (inStock) having.push(sql`available > 0`)

    const base = sql`
        with base as (
          select p.id, p.name, p.slug, p.type, p.is_official_store, p.published_at, p.created_at, p.short_description,
                 b.name as brand_name, b.slug as brand_slug, c.name as category_name, c.slug as category_slug,
                 dv.id as variant_id, dv.price_kobo, dv.compare_at_kobo,
                 case when dv.compare_at_kobo > dv.price_kobo then (dv.compare_at_kobo - dv.price_kobo)::float / dv.compare_at_kobo end as discount_ratio,
                 (select count(*) from product_variants v where v.product_id = p.id and v.is_active)::int as variant_count,
                 (select coalesce(sum(greatest(v.on_hand - v.reserved, 0)), 0) from product_variants v where v.product_id = p.id and v.is_active)::int as available,
                 (select coalesce(sum(v.low_stock_threshold), 0) from product_variants v where v.product_id = p.id and v.is_active)::int as low_threshold,
                 (select round(avg(r.rating)::numeric, 1) from reviews r where r.product_id = p.id and r.status = 'APPROVED') as rating_avg,
                 (select count(*) from reviews r where r.product_id = p.id and r.status = 'APPROVED')::int as review_count,
                 (select coalesce(sum(oi.quantity), 0) from order_items oi join orders o on o.id = oi.order_id
                    where oi.product_id = p.id and o.payment_status in ('PAID','PARTIALLY_REFUNDED') and o.paid_at > now() - interval '90 days')::int as sold_qty,
                 (select coalesce(json_agg(i.url order by i.sort_order), '[]'::json) from (select url, sort_order from product_images pi where pi.product_id = p.id order by sort_order limit 4) i) as images
          from products p
          left join brands b on b.id = p.brand_id
          left join categories c on c.id = p.category_id
          join lateral (select v.* from product_variants v where v.product_id = p.id and v.is_active order by v.price_kobo asc, v.sort_order limit 1) dv on true
          where ${sql.join(where, sql` and `)}
        )`
    const filter = having.length ? sql`where ${sql.join(having, sql` and `)}` : sql``
    // When searching with the default sort, put the closest name matches first: the product whose name
    // matches best (shortest name containing the words) beats accessories "for" that product.
    const searchRank = q && (!sort || sort === 'newest')
        ? sql`(lower(name) = lower(${String(q).trim()})) desc, (name ilike ${'%' + String(q).trim().replace(/[%_\\]/g, (m) => '\\' + m) + '%'}) desc, (type = 'PHONE') desc, length(name) asc, `
        : sql``
    const order = sql`${searchRank}${SORTS[sort] || SORTS.newest}`
    const [rowsRes, countRes] = await Promise.all([
        db.execute(sql`${base} select * from base ${filter} order by ${order} limit ${perPage} offset ${(page - 1) * perPage}`),
        db.execute(sql`${base} select count(*)::int as n, min(price_kobo) as min_price, max(price_kobo) as max_price from base ${filter}`),
    ])
    const total = countRes.rows[0]?.n || 0
    return {
        items: rowsRes.rows.map(toCard),
        total, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)),
    }
}

function toCard(r) {
    return {
        id: r.id, name: r.name, slug: r.slug, type: r.type, brand: r.brand_name, brandSlug: r.brand_slug,
        category: r.category_name, categorySlug: r.category_slug,
        variantId: r.variant_id, variantCount: r.variant_count,
        priceKobo: Number(r.price_kobo), compareAtKobo: r.compare_at_kobo ? Number(r.compare_at_kobo) : null,
        discount: discountPercent(Number(r.price_kobo), r.compare_at_kobo ? Number(r.compare_at_kobo) : null),
        available: r.available, lowStock: r.available > 0 && r.available <= Math.max(r.low_threshold, 1),
        rating: r.rating_avg ? Number(r.rating_avg) : null, reviewCount: r.review_count,
        images: r.images || [], isOfficialStore: r.is_official_store, soldQty: r.sold_qty,
    }
}

export async function getProductBySlug(slug) {
    const rows = await db.select({ p: products, brand: brands, category: categories })
        .from(products).leftJoin(brands, eq(brands.id, products.brandId)).leftJoin(categories, eq(categories.id, products.categoryId))
        .where(and(eq(products.slug, slug), eq(products.status, 'PUBLISHED'))).limit(1)
    if (!rows[0]) return null
    const { p, brand, category } = rows[0]
    const [variants, images, revs, summary] = await Promise.all([
        db.select().from(pv).where(and(eq(pv.productId, p.id), eq(pv.isActive, true))).orderBy(asc(pv.sortOrder), asc(pv.priceKobo)),
        db.select().from(productImages).where(eq(productImages.productId, p.id)).orderBy(asc(productImages.sortOrder)),
        db.select({ id: reviews.id, customerName: reviews.customerName, rating: reviews.rating, title: reviews.title, body: reviews.body, createdAt: reviews.createdAt, verified: sql`${reviews.orderId} is not null` })
            .from(reviews).where(and(eq(reviews.productId, p.id), eq(reviews.status, 'APPROVED'))).orderBy(desc(reviews.createdAt)).limit(30),
        db.execute(sql`select round(avg(rating)::numeric,1) as avg, count(*)::int as n,
            count(*) filter (where rating=5)::int as r5, count(*) filter (where rating=4)::int as r4, count(*) filter (where rating=3)::int as r3,
            count(*) filter (where rating=2)::int as r2, count(*) filter (where rating=1)::int as r1
            from reviews where product_id = ${p.id} and status = 'APPROVED'`),
    ])
    const s = summary.rows[0]
    return {
        ...p, brand, category, images,
        variants: variants.map((v) => ({
            id: v.id, sku: v.sku, name: v.name, attributes: v.attributes, priceKobo: v.priceKobo, compareAtKobo: v.compareAtKobo,
            discount: discountPercent(v.priceKobo, v.compareAtKobo), available: Math.max(v.onHand - v.reserved, 0),
            lowStock: v.onHand - v.reserved > 0 && v.onHand - v.reserved <= Math.max(v.lowStockThreshold, 1), tracking: v.tracking,
        })),
        reviews: revs,
        rating: { avg: s.avg ? Number(s.avg) : null, count: s.n, breakdown: [s.r5, s.r4, s.r3, s.r2, s.r1] },
    }
}

export const getNavCategories = unstable_cache(async () => {
    return db.select({ id: categories.id, name: categories.name, slug: categories.slug, parentId: categories.parentId, imageUrl: categories.imageUrl })
        .from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder), asc(categories.name))
}, ['nav-categories'], { revalidate: 60, tags: ['catalog'] })
export const getCategoryBySlug = unstable_cache(async (slug) => {
    const r = await db.select().from(categories).where(and(eq(categories.slug, slug), eq(categories.isActive, true))).limit(1)
    return r[0] || null
}, ['category-by-slug'], { revalidate: 60, tags: ['catalog'] })
export const getBrandBySlug = unstable_cache(async (slug) => {
    const r = await db.select().from(brands).where(and(eq(brands.slug, slug), eq(brands.isActive, true))).limit(1)
    return r[0] || null
}, ['brand-by-slug'], { revalidate: 60, tags: ['catalog'] })
/** Active brands with their published-product counts; pass `category` (slug) to count only that category (and its sub-categories). */
export const getActiveBrands = unstable_cache(async ({ category } = {}) => {
    const inCategory = category
        ? sql`and p.category_id in (select id from categories where slug = ${category} or parent_id = (select id from categories where slug = ${category}))`
        : sql``
    const res = await db.execute(sql`select b.id, b.name, b.slug, b.logo_url, count(p.id)::int as product_count
        from brands b left join products p on p.brand_id = b.id and p.status = 'PUBLISHED' ${inCategory}
        where b.is_active group by b.id order by product_count desc, b.name`)
    return res.rows
}, ['active-brands'], { revalidate: 60, tags: ['catalog'] })

/** Server-side cart pricing: never trust prices sent from the browser. */
export async function priceCart(items) {
    const ids = [...new Set(items.map((i) => i.variantId))]
    if (!ids.length) return []
    const rows = await db.execute(sql`
        select v.id, v.sku, v.name as variant_name, v.price_kobo, v.compare_at_kobo, greatest(v.on_hand - v.reserved, 0)::int as available,
               v.is_active, p.id as product_id, p.name, p.slug, p.status,
               (select url from product_images pi where pi.product_id = p.id order by sort_order limit 1) as image
        from product_variants v join products p on p.id = v.product_id where v.id in ${sql`(${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`}`)
    return rows.rows.map((r) => ({
        variantId: r.id, productId: r.product_id, name: r.name, slug: r.slug, variantName: r.variant_name, sku: r.sku, image: r.image,
        priceKobo: Number(r.price_kobo), compareAtKobo: r.compare_at_kobo ? Number(r.compare_at_kobo) : null,
        available: r.available, purchasable: r.is_active && r.status === 'PUBLISHED' && r.available > 0,
    }))
}

export async function sitemapEntries() {
    const [prods, cats, brs] = await Promise.all([
        db.select({ slug: products.slug, updatedAt: products.updatedAt }).from(products).where(eq(products.status, 'PUBLISHED')),
        db.select({ slug: categories.slug }).from(categories).where(eq(categories.isActive, true)),
        db.select({ slug: brands.slug }).from(brands).where(eq(brands.isActive, true)),
    ])
    return { products: prods, categories: cats, brands: brs }
}

// ------------------------------------------------------------------ admin catalogue

export async function adminListProducts({ q, status, categoryId, brandId, page = 1, perPage = 25 }) {
    const where = [sql`true`]
    if (q) { const like = `%${q.trim()}%`; where.push(sql`(p.name ilike ${like} or exists (select 1 from product_variants v where v.product_id = p.id and v.sku ilike ${like}))`) }
    if (status) where.push(sql`p.status = ${status}`)
    if (categoryId) where.push(sql`p.category_id = ${categoryId}`)
    if (brandId) where.push(sql`p.brand_id = ${brandId}`)
    const w = sql.join(where, sql` and `)
    const [rows, count] = await Promise.all([
        db.execute(sql`select p.id, p.name, p.slug, p.type, p.status, p.is_featured, p.updated_at, b.name as brand, c.name as category,
            (select url from product_images pi where pi.product_id = p.id order by sort_order limit 1) as image,
            (select min(price_kobo) from product_variants v where v.product_id = p.id and v.is_active) as min_price,
            (select max(price_kobo) from product_variants v where v.product_id = p.id and v.is_active) as max_price,
            (select coalesce(sum(on_hand),0)::int from product_variants v where v.product_id = p.id) as on_hand,
            (select coalesce(sum(reserved),0)::int from product_variants v where v.product_id = p.id) as reserved,
            (select count(*)::int from product_variants v where v.product_id = p.id) as variant_count
            from products p left join brands b on b.id = p.brand_id left join categories c on c.id = p.category_id
            where ${w} order by p.updated_at desc limit ${perPage} offset ${(page - 1) * perPage}`),
        db.execute(sql`select count(*)::int as n from products p where ${w}`),
    ])
    return { items: rows.rows, total: count.rows[0].n, page, perPage, pages: Math.max(1, Math.ceil(count.rows[0].n / perPage)) }
}

export async function adminGetProduct(id) {
    const p = (await db.select().from(products).where(eq(products.id, id)).limit(1))[0]
    if (!p) throw notFound('Product')
    const [variants, images] = await Promise.all([
        db.select().from(pv).where(eq(pv.productId, id)).orderBy(asc(pv.sortOrder)),
        db.select().from(productImages).where(eq(productImages.productId, id)).orderBy(asc(productImages.sortOrder)),
    ])
    return { ...p, variants, images }
}

async function uniqueSlug(tx, base, excludeId) {
    let slug = slugify(base) || 'product'
    for (let i = 0; i < 50; i++) {
        const candidate = i ? `${slug}-${i + 1}` : slug
        const hit = await tx.select({ id: products.id }).from(products).where(eq(products.slug, candidate)).limit(1)
        if (!hit[0] || hit[0].id === excludeId) return candidate
    }
    return `${slug}-${Date.now()}`
}

/** Give every variant without a SKU a generated one (BRAND-MODEL-OPTIONS), unique across the catalogue. */
async function fillMissingSkus(tx, input, productId) {
    const brandName = input.brandId ? (await tx.select({ name: brands.name }).from(brands).where(eq(brands.id, input.brandId)))[0]?.name : null
    const taken = new Set(input.variants.filter((v) => v.sku).map((v) => v.sku.toUpperCase()))
    for (const v of input.variants) {
        if (v.sku) continue
        const base = suggestSku({ productName: input.name, brandName, attributes: v.attributes })
        const rows = await tx.execute(sql`select upper(sku) as sku from product_variants
            where (upper(sku) = ${base} or upper(sku) like ${base + '-%'}) ${productId ? sql`and product_id <> ${productId}` : sql``}`)
        for (const r of rows.rows) taken.add(r.sku)
        let sku = base
        for (let n = 2; taken.has(sku); n++) sku = `${base}-${n}`
        taken.add(sku)
        v.sku = sku
    }
}

/** Create or update a product with its variants and images (one transaction). */
export async function saveProduct(input, actor, id) {
    const typed = input.variants.filter((v) => v.sku).map((v) => v.sku.toUpperCase())
    if (new Set(typed).size !== typed.length) throw badRequest('Each variant must have a unique SKU')
    for (const v of input.variants) if (v.compareAtKobo && v.compareAtKobo <= v.priceKobo) v.compareAtKobo = null

    return db.transaction(async (tx) => {
        let existing = null
        if (id) {
            existing = (await tx.select().from(products).where(eq(products.id, id)).for('update'))[0]
            if (!existing) throw notFound('Product')
        }
        if (input.variants.some((v) => !v.sku)) await fillMissingSkus(tx, input, id)
        const slug = await uniqueSlug(tx, input.slug || input.name, id)
        const values = {
            name: input.name, slug, type: input.type, brandId: input.brandId || null, categoryId: input.categoryId || null,
            shortDescription: input.shortDescription, description: input.description, specs: input.specs,
            warrantyMonths: input.warrantyMonths, warrantyText: input.warrantyText, status: input.status,
            isFeatured: input.isFeatured, isNewArrival: input.isNewArrival, isOfficialStore: input.isOfficialStore,
            seoTitle: input.seoTitle, seoDescription: input.seoDescription, updatedAt: new Date(),
            publishedAt: input.status === 'PUBLISHED' ? existing?.publishedAt || new Date() : existing?.publishedAt || null,
        }
        let productId = id
        if (id) await tx.update(products).set(values).where(eq(products.id, id))
        else productId = (await tx.insert(products).values(values).returning({ id: products.id }))[0].id

        // Variants: update by id, insert new, deactivate removed (never delete: history references them).
        const current = await tx.select().from(pv).where(eq(pv.productId, productId))
        const keep = new Set()
        for (const [i, v] of input.variants.entries()) {
            const data = {
                sku: v.sku.toUpperCase(), name: v.name, attributes: v.attributes, priceKobo: v.priceKobo, compareAtKobo: v.compareAtKobo || null,
                tracking: v.tracking, lowStockThreshold: v.lowStockThreshold, isActive: v.isActive, sortOrder: i, updatedAt: new Date(),
            }
            const match = v.id && current.find((c) => c.id === v.id)
            if (match) {
                if (match.tracking !== v.tracking && (match.onHand > 0 || match.reserved > 0)) throw badRequest(`Can't change tracking mode for ${match.sku} while it has stock`)
                const priceChanged = match.priceKobo !== v.priceKobo
                await tx.update(pv).set(data).where(eq(pv.id, match.id))
                if (priceChanged) await audit({ actor, action: 'variant.price_change', entityType: 'variant', entityId: match.id, data: { sku: data.sku, from: match.priceKobo, to: v.priceKobo } }, tx)
                keep.add(match.id)
            } else {
                const created = await tx.insert(pv).values({ ...data, productId, costKobo: v.costKobo || 0 }).returning({ id: pv.id })
                keep.add(created[0].id)
            }
        }
        for (const c of current) if (!keep.has(c.id) && c.isActive) await tx.update(pv).set({ isActive: false }).where(eq(pv.id, c.id))

        await tx.delete(productImages).where(eq(productImages.productId, productId))
        if (input.images.length) {
            await tx.insert(productImages).values(input.images.map((img, i) => ({ productId, url: img.url, alt: img.alt || input.name, sortOrder: i })))
        }
        await audit({ actor, action: id ? 'product.update' : 'product.create', entityType: 'product', entityId: productId, data: { name: input.name, status: input.status } }, tx)
        return { id: productId, slug }
    })
}

export async function setProductStatus(id, status, actor) {
    const r = await db.update(products).set({ status, updatedAt: new Date(), ...(status === 'PUBLISHED' ? { publishedAt: sql`coalesce(${products.publishedAt}, now())` } : {}) })
        .where(eq(products.id, id)).returning({ id: products.id, slug: products.slug })
    if (!r[0]) throw notFound('Product')
    await audit({ actor, action: `product.${status.toLowerCase()}`, entityType: 'product', entityId: id })
    return r[0]
}

// categories & brands
export async function adminListCategories() {
    const r = await db.execute(sql`select c.*, (select count(*)::int from products p where p.category_id = c.id) as product_count from categories c order by c.sort_order, c.name`)
    return r.rows
}
export async function saveCategory(input, actor, id) {
    const values = { name: input.name, slug: slugify(input.slug || input.name), parentId: input.parentId || null, description: input.description, imageUrl: input.imageUrl,
        seoTitle: input.seoTitle, seoDescription: input.seoDescription, sortOrder: input.sortOrder ?? 0, isActive: input.isActive ?? true }
    if (id && values.parentId === id) throw badRequest('A category cannot be its own parent')
    const r = id ? await db.update(categories).set(values).where(eq(categories.id, id)).returning() : await db.insert(categories).values(values).returning()
    if (!r[0]) throw notFound('Category')
    await audit({ actor, action: id ? 'category.update' : 'category.create', entityType: 'category', entityId: r[0].id, data: { name: values.name } })
    return r[0]
}
export async function adminListBrands() {
    const r = await db.execute(sql`select b.*, (select count(*)::int from products p where p.brand_id = b.id) as product_count from brands b order by b.name`)
    return r.rows
}
export async function saveBrand(input, actor, id) {
    const values = { name: input.name, slug: slugify(input.slug || input.name), logoUrl: input.logoUrl, description: input.description, isActive: input.isActive ?? true }
    const r = id ? await db.update(brands).set(values).where(eq(brands.id, id)).returning() : await db.insert(brands).values(values).returning()
    if (!r[0]) throw notFound('Brand')
    await audit({ actor, action: id ? 'brand.update' : 'brand.create', entityType: 'brand', entityId: r[0].id, data: { name: values.name } })
    return r[0]
}

/** Variant search for POS, purchase orders and stock receiving. */
export async function searchVariants(q, { includeInactive = false, limit = 20 } = {}) {
    const like = `%${String(q || '').trim()}%`
    const r = await db.execute(sql`select v.id, v.sku, v.name as variant_name, v.price_kobo, v.cost_kobo, v.tracking, v.on_hand, v.reserved,
            greatest(v.on_hand - v.reserved, 0)::int as available, p.name as product_name, p.id as product_id, p.status,
            (select url from product_images pi where pi.product_id = p.id order by sort_order limit 1) as image
        from product_variants v join products p on p.id = v.product_id
        where (p.name ilike ${like} or v.sku ilike ${like} or v.name ilike ${like}) ${includeInactive ? sql`` : sql`and v.is_active and p.status <> 'ARCHIVED'`}
        order by p.name, v.sort_order limit ${limit}`)
    return r.rows
}
export { inArray }
