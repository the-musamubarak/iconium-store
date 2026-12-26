# ICONIUM — DeGreat Communication Company

A single-store e-commerce and retail management platform built for a client, DeGreat Communication Company, a Nigerian smartphone, electronics and accessories business. It started from the open-source GoCart template, which had screens but no working system behind them, and was turned into a full-stack store with an admin panel.

**Customers** browse a fast, SEO-friendly store, order without creating an account, pay by **bank transfer**, and upload their receipt on the site or send it on **WhatsApp**.
**Staff** confirm payments, dispatch orders with **IMEI tracking**, record in-store sales, manage stock, suppliers and expenses, and see real revenue and profit.

**Live demo:** [iconium-store-mu.vercel.app](https://iconium-store-mu.vercel.app)

## Screenshots
Click any image to see the full page. More are in [portfolio-screenshots](portfolio-screenshots/).

### Storefront

| | |
|---|---|
| **Homepage**<br>[![Homepage](portfolio-screenshots/previews/01-homepage.png)](portfolio-screenshots/01-homepage.png) | **Category page with filters**<br>[![Category page with filters](portfolio-screenshots/previews/03-smartphones.png)](portfolio-screenshots/03-smartphones.png) |
| **Product page**<br>[![Product page](portfolio-screenshots/previews/22-product-detail.png)](portfolio-screenshots/22-product-detail.png) | **Order tracking**<br>[![Order tracking](portfolio-screenshots/previews/09-track-order.png)](portfolio-screenshots/09-track-order.png) |

### Admin panel

| | |
|---|---|
| **Dashboard**<br>[![Dashboard](portfolio-screenshots/previews/10-admin-dashboard.png)](portfolio-screenshots/10-admin-dashboard.png) | **Reports (profit & loss)**<br>[![Reports (profit & loss)](portfolio-screenshots/previews/15-admin-reports.png)](portfolio-screenshots/15-admin-reports.png) |
| **Inventory**<br>[![Inventory](portfolio-screenshots/previews/13-admin-inventory.png)](portfolio-screenshots/13-admin-inventory.png) | **Orders**<br>[![Orders](portfolio-screenshots/previews/11-admin-orders.png)](portfolio-screenshots/11-admin-orders.png) |
| **In-store sale (POS)**<br>[![In-store sale (POS)](portfolio-screenshots/previews/16-admin-pos.png)](portfolio-screenshots/16-admin-pos.png) | **Staff sign in**<br>[![Staff sign in](portfolio-screenshots/previews/04-admin-login.png)](portfolio-screenshots/04-admin-login.png) |

## Features

**Storefront**
- GoCart hero (layout preserved) with ICONIUM copy; Jumia-style product cards (image carousel, wishlist, discount %, low-stock flag, Official Store badge, quick add)
- Category and brand pages (`/c/smartphones`, `/b/samsung`), search, filters, sorting, pagination
- Product pages with variants (RAM/storage/colour/condition), specs, warranty, delivery fees by state and verified reviews
- Cart (prices re-checked on the server), guest checkout, Nigerian states, delivery zones, store pickup, coupons
- Order page: bank details with copy buttons, reservation countdown, **receipt upload**, **"Send receipt on WhatsApp"** with a pre-filled message, progress timeline, reviews after delivery
- Order tracking by order number + phone; wishlist saved on the device; floating WhatsApp button
- SEO: dynamic titles and descriptions, canonical URLs, sitemap.xml, robots.txt, Open Graph, schema.org (Organization, WebSite + SearchAction, Product/Offer, AggregateRating only from real reviews, BreadcrumbList), noindex on filtered URLs
- Info pages: About, Contact, How to pay, Delivery & returns, Privacy (NDPA), Terms

**Admin panel (`/admin`)**
- Dashboard: revenue, net sales, gross and net profit, orders, AOV, customers, inventory value, low/out-of-stock counts, charts (sales and profit trend, payment methods, brands, categories, order status), date presets and comparison with the previous period
- Orders: receipt review, **payment confirmation** (bank-verified), status workflow, **IMEI assignment on dispatch**, tracking refs, notes, cancellation, returns (restock or damaged), refunds, printable invoice/receipt
- **In-store sale (POS)** for walk-in, phone and WhatsApp sales, with IMEI scanning
- Products and variants, images (upload/reorder), specs, SEO fields; categories and brands
- **Inventory**: on hand / reserved / available / damaged, receiving with weighted-average cost, adjustments, immutable stock ledger
- **IMEI/serial registry**: every phone from receipt to sale to customer; duplicate and invalid (Luhn) IMEIs are rejected
- Suppliers, purchase orders (receive with IMEIs), supplier payments and balances
- Customers (built automatically from orders) with lifetime spend and devices owned
- Expenses, **profit & loss**, product performance, sales CSV export
- Staff accounts with 6 roles + 33 granular permissions, per-person overrides, suspension, login history, activity log, password re-confirmation for sensitive actions
- Coupons, delivery zones, review moderation, store settings (bank, WhatsApp, rules), append-only audit log, in-app notifications, optional email

## Tech stack
Next.js 15 (App Router, Server Components) · React 19 · Tailwind CSS 4 · PostgreSQL · Drizzle ORM (SQL migrations) · Zod validation · Recharts · Vercel Blob / local disk storage · Vitest.

Read more: [ARCHITECTURE.md](ARCHITECTURE.md) · [DATABASE_PLAN.md](DATABASE_PLAN.md) · [API_DOCUMENTATION.md](API_DOCUMENTATION.md) · [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) · [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md)

## Run it on your computer
Requirements: Node.js 20+, a PostgreSQL database (a free [Neon](https://neon.tech) database is easiest).

```bash
npm install
# edit .env.local: paste your DATABASE_URL / DATABASE_URL_UNPOOLED (see .env.example)
npm run db:migrate
npm run db:seed:demo      # roles, owner account, zones, categories + a starter catalogue of 25 products
npm run dev               # http://localhost:3000   admin: http://localhost:3000/admin
```
Sign in at `/admin` with `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` from `.env.local`.

| Script | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Develop / build / run production |
| `npm run db:migrate` | Apply SQL migrations in `drizzle/` |
| `npm run db:seed` / `db:seed:demo` | Seed base data / plus a starter catalogue (safe to re-run) |
| `npm run db:generate` | Create a new migration after editing `lib/server/db/schema.js` |
| `npm test` | Unit + integration tests (needs a PostgreSQL `TEST_DATABASE_URL`; the test database is reset each run) |
| `npm run start:cpanel` | Start with `server.cjs` (cPanel/VPS) |

## Deploy
See **[DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)**: Vercel + Neon + Blob (recommended, fully automatic migrations and seeding) or NairaHost/cPanel/VPS.

**Before taking orders:** set the shop's own bank account and WhatsApp number in **Admin → Store settings**.

## Project layout
```
app/(public)/        storefront pages          app/admin/(panel)/   admin panel pages
app/api/v1/          REST API (92 endpoints)   components/          UI (components/admin = admin panel)
lib/server/          db, auth, RBAC, services (business logic), validation, storage
lib/                 shared helpers (money, Nigeria, permissions)   drizzle/   SQL migrations
scripts/             migrate & seed            tests/               Vitest suites
```

## License
MIT. Based on [GoCart](https://github.com/GreatStackDev/gocart) by GreatStack (see LICENSE.md).
