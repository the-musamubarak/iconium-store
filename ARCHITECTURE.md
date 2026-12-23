# ICONIUM — Architecture (as built)

> The original GoCart audit is in `PROJECT_AUDIT.md`. GoCart was a frontend-only template with dummy data, no backend, no database and no auth. This document describes the system as implemented.

## 1. Overview

```
┌──────────────────────────────── Next.js 15 (App Router) ─────────────────────────────────┐
│  Storefront  app/(public)/*      Server Components → read services directly (SEO, fast)  │
│  Back office app/admin/(panel)/* Server Components (reads) + client components (actions) │
│  REST API    app/api/v1/**       route() wrapper: origin check → session → permission →  │
│                                   zod validation → service → { success, data | error }   │
│  middleware.js                   quick redirect of signed-out users away from /admin     │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│  lib/server/services/*   ALL business rules & DB transactions                            │
│     catalog · inventory · orders · purchasing · finance · admin (staff/customers/...)    │
│  lib/server/{auth, route, errors, validation, audit, rate-limit, storage, notify, ...}   │
│  lib/server/db           Drizzle ORM + node-postgres pool; schema.js; migrations/drizzle │
└───────────┬─────────────────────────┬─────────────────────────┬──────────────────────────┘
            ▼                         ▼                         ▼
      PostgreSQL (Neon)      Vercel Blob  or  ./storage/uploads   SMTP (optional)
```

Server pages call services in-process; the browser and external tools call the same services through the REST API. Business logic exists once, in `lib/server/services`.

## 2. Decisions

| Area | Decision | Why |
|---|---|---|
| Hosting | Vercel (`fra1`) + Neon (eu-central-1) + Vercel Blob; or cPanel/VPS via `server.cjs` | Owner's choice of Vercel; NairaHost fallback supported |
| ORM | **Drizzle** (pure JS, plain SQL migrations) instead of Prisma | GoCart never actually used Prisma. Drizzle has no native engine download, works the same on Vercel and cPanel, and is lighter on serverless cold starts |
| Language | JavaScript + zod runtime validation | Matches the existing codebase |
| Money | Integer **kobo** in `bigint` columns; whole-naira display; coupon discounts rounded to whole naira | No float rounding; customers transfer round amounts |
| Payments | **Bank transfer + receipt (upload or WhatsApp)**, confirmed by staff; cash/POS for in-store | Owner's requirement; no gateway for now |
| Customer accounts | **None.** Guest checkout; customers identified by normalised phone number; private order link (random token) + track by number + phone | Simpler purchase; still gives customer history and analytics |
| Staff auth | Own DB sessions: random 256-bit token in an `HttpOnly`, `Secure`, `SameSite=Lax` (`__Host-` in production) cookie, SHA-256 hash stored; scrypt password hashes | Full control of roles, suspension, login history, re-auth; no extra service |
| RBAC | 6 seeded roles + 33 permissions; per-user GRANT/DENY overrides; checked server-side in every admin route and page | Brief requirement |
| Stock | Quantities on the variant row (`on_hand`, `reserved`, `damaged`), changed only inside transactions with `SELECT … FOR UPDATE`; immutable `stock_movements` ledger | Prevents overselling; full history |
| Phones | One `serial_units` row per device (IMEI1/IMEI2/serial, unique, Luhn-checked); assigned to the order when stock is issued | Physical-unit tracking and warranty |
| Background jobs | Lazy release of expired reservations (on checkout and admin views) + daily Vercel cron | Works within Vercel Hobby cron limits |
| Uploads | Magic-byte type check, 4 MB limit, random file names; Blob on Vercel, disk on cPanel served by a path-safe route | Security + portability |

## 3. Order lifecycle

```
Online:  PENDING ──(staff confirms bank payment)──▶ CONFIRMED ─▶ PROCESSING ─▶ READY_FOR_DISPATCH ─▶ SHIPPED ─▶ DELIVERED
            │  stock reserved                                           ▲ stock issued here (IMEIs → SOLD, cost captured)
            └─(reservation expires / staff cancels)─▶ CANCELLED (reservation released; late payment can reopen it)
In-store: created as PAID + DELIVERED, stock issued immediately.
After delivery: returns (restock or damaged) → RETURNED; refunds → PARTIALLY_REFUNDED / REFUNDED.
```
Payment status: `UNPAID → AWAITING_CONFIRMATION (receipt uploaded) → PAID → (PARTIALLY_)REFUNDED`. Only `POST /admin/orders/{id}/confirm-payment` (permission `orders.confirm_payment`) can mark an order paid.

## 4. Accounting rules (implemented in `services/finance.js`)
- **Revenue** = product line totals of orders whose payment is confirmed, dated by `paid_at` (Africa/Lagos).
- **Net sales** = revenue − discounts − refunds (refunds dated by refund date).
- **COGS** = unit cost captured when stock was issued (or the current weighted-average cost if not yet issued) × quantity, minus the cost of restocked returns.
- **Gross profit** = net sales − COGS. **Net profit** = gross profit + delivery fees collected − operating expenses.
- **Weighted-average cost** updates on each receipt; phones also keep their exact unit cost.
- All figures are computed from immutable records; there are no running totals that can drift.

## 5. Roles (default permissions — editable by the owner)

| | Owner | Store manager | Sales rep | Inventory officer | Accountant | Customer support |
|---|---|---|---|---|---|---|
| Dashboard | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Products / prices | ✔ | ✔ | view | view | view | view |
| Inventory, receiving, IMEI | ✔ | ✔ | view | ✔ | view | view |
| Orders: update / cancel | ✔ | ✔ | update | view | view | update |
| Confirm payments, refunds | ✔ | ✔ | — | — | ✔ | — |
| In-store sales (POS) | ✔ | ✔ | ✔ | — | — | — |
| Customers | ✔ | ✔ | ✔ | — | view | ✔ |
| Suppliers / purchase orders | ✔ | ✔ | — | ✔ | view + supplier payments | — |
| Costs, profit, expenses | ✔ | — | — | — | ✔ | — |
| Staff, settings | ✔ | staff view | — | — | — | — |
| Audit log | ✔ | — | — | — | ✔ | — |

Sensitive actions (staff and roles, settings incl. bank details, refunds) require the password to have been re-entered within 15 minutes.

## 6. SEO
Server-rendered catalogue with ISR (`revalidate` 2–5 min, plus on-demand revalidation when products, reviews or settings change); `generateMetadata` per product, category and brand; canonical URLs; filtered, sorted and search URLs are `noindex, follow`; `sitemap.xml` and `robots.txt` generated from the DB; JSON-LD Organization, WebSite + SearchAction, Product + Offer/AggregateOffer, AggregateRating (approved reviews only) and BreadcrumbList; `next/image` with AVIF/WebP and responsive sizes; self-hosted font.

## 7. Folder map
```
app/(public)/            /, /shop, /c/[slug], /b/[slug], /p/[slug], /cart, /checkout, /order/[number], /track, /wishlist, info pages
app/admin/login          staff sign-in
app/admin/(panel)/       dashboard, orders, pos, products, catalog, inventory, imei, suppliers, purchase-orders,
                         customers, reports, expenses, coupons, reviews, delivery, staff, settings, audit, account
app/admin/print/invoice  printable invoice/receipt
app/api/v1/              REST API (see API_DOCUMENTATION.md)
app/uploads/[...path]    serves local uploads on cPanel/VPS
lib/server/services      business logic          lib/server/db   schema + connection
drizzle/                 SQL migrations          scripts/        migrate.mjs, seed.mjs
tests/                   unit.test.js, business.test.js (real PostgreSQL)
```
