# ICONIUM — Project Audit (Phase 0 & 1)

> **Historical document.** This is the audit of the original GoCart code before the rebuild. Every gap listed here has since been addressed. See `DEVELOPMENT_PROGRESS.md` and `SECURITY_AUDIT.md` for the current status.

**Audited:** 19 Dec 2026 · **Repo:** `https://github.com/GreatStackDev/gocart` (commit `8366667`) · **Branch:** `iconium/phase-0-1-audit`

## 1. Executive summary

GoCart is a **frontend-only UI template**, not a working e-commerce app. It has:

- **No backend.** There is no `app/api/` directory, no server actions, no route handlers and no middleware.
- **No database connection.** `prisma/schema.prisma` exists, but Prisma is not in `package.json`, there are no migrations, and no code imports a Prisma client.
- **No authentication.** Admin and vendor "guards" are hardcoded: `setIsAdmin(true)` / `setIsSeller(true)`. Anyone who visits `/admin` or `/store` gets full access. This was confirmed against a running build (both return HTTP 200 and show their dashboards).
- **All data is static dummy data** from `assets/assets.js`, loaded into Redux on page load. Every "fetch" function just copies a dummy array.
- **Every write action is an empty stub.** Add product, place order, add address, apply coupon, approve store, update order status, toggle stock and submit rating all just close a modal or redirect.

**Consequence for the plan:** there is almost no backend to "preserve" or "migrate". The useful assets are the **UI components, layouts, Tailwind styling, the hero design, and the Prisma schema as a starting sketch**. Phases 2–12 are effectively a greenfield backend built underneath an existing UI. Because no database has ever existed, there is **no production data at risk**: the "safe, non-destructive migration" requirement applies from the first real migration onwards.

## 2. Verified technology stack

| Layer | Actual | Notes |
|---|---|---|
| Framework | Next.js **15.3.5** (App Router), React 19.2 | JavaScript (JSX), no TypeScript |
| Styling | Tailwind CSS v4 (`@tailwindcss/postcss`) | |
| State | Redux Toolkit (cart, product, address, rating slices) | Client-only, not persisted. The cart is lost on refresh |
| Charts | Recharts 3 | Used in admin dashboard |
| Icons / toasts | lucide-react, react-hot-toast | |
| Database | Prisma schema targets **PostgreSQL** (`DATABASE_URL`, `DIRECT_URL`, driverAdapters preview) | Unused, and Prisma isn't installed |
| Auth | **None** | |
| File storage | **None** | Product images are local PNGs in `/assets` |
| Payments | **None** | UI shows "COD" and "Stripe Payment" radio buttons only |
| Email / notifications | **None** | Newsletter form does nothing |
| Tests | **None** | No test runner or test files |
| Deployment config | None beyond Next defaults; `images.unoptimized: true` | |
| Env | `.env.example` has a single var: `NEXT_PUBLIC_CURRENCY_SYMBOL='$'` | |

## 3. Build and runtime verification

| Check | Result |
|---|---|
| `npm install` | ✅ OK |
| `npm run build` | ❌ Fails in this sandbox because `next/font/google` (Outfit) can't reach fonts.googleapis.com. This is environmental, but self-hosting the font (`@fontsource/outfit` or `next/font/local`) would make builds reliable and is planned in Phase 7/8. |
| Build with the font temporarily stubbed | ✅ Compiles; 19 routes; **all static (○) or client-dynamic, zero API routes** |
| `next start` route probe | `/`, `/shop`, `/product/prod_1`, `/admin`, `/store` → 200; `/api/products` → 404 |
| `/admin` access without login | ❌ **Full admin dashboard served to anonymous visitor** |
| `npm audit --omit=dev` | ❌ **6 vulnerabilities: 1 critical, 4 high, 1 moderate.** See SECURITY_AUDIT.md |

## 4. Feature-by-feature status

Legend: ✅ Fully functional · 🟡 Partial · 🎨 UI-only · 🧪 Mocked (dummy data) · ❌ Broken · ⛔ Not implemented · 🗑️ Unnecessary for single store

### 4.1 Storefront

| Feature | Status | Evidence |
|---|---|---|
| Homepage layout (Hero, Latest, Best Selling, Specs, Newsletter) | 🧪 | Renders from `productDummyData` |
| Hero (mint panel + 2 side panels) | 🎨 | `components/Hero.jsx`. Headline already reads "Gadgets you'll love. Prices you'll trust."; price `{currency}4.90`; CTA "LEARN MORE" goes nowhere |
| Top promo banner ("claim NEW20") | 🎨 | Copies a hardcoded code to the clipboard; the code isn't validated anywhere |
| Categories marquee | 🎨 | Static list from `assets.categories` |
| Product card | 🧪 | Image, name, star rating, price. No wishlist, discount %, stock, badges or add-to-cart. Divides by `rating.length` → **NaN when a product has no ratings** |
| Shop / product listing | 🟡 | Client-side name search on dummy array only. No category, brand or price filters, sorting or pagination |
| Search (navbar) | 🟡 | Routes to `/shop?search=`; filters dummy list client-side |
| Product details page | 🧪 | Finds product in the Redux dummy list; gallery, description and reviews tabs are UI only |
| Cart | 🟡 | Redux add/remove/qty works **in memory only**; lost on refresh; prices trusted from client |
| Checkout / Order summary | ⛔ | `handlePlaceOrder` only does `router.push('/orders')`. No order is created |
| Coupon apply | ⛔ | `handleCouponCode` is empty |
| Address add | ⛔ | Modal closes without saving; US-style fields (zip, country) |
| Customer orders page | 🧪 | Shows `orderDummyData` |
| Rating / review submit | ⛔ | Validates, then closes modal. Nothing is saved |
| Vendor shop page `/shop/[username]` | 🧪 🗑️ | Dummy store |
| Create store `/create-store` | ⛔ 🗑️ | Vendor onboarding form with stubbed submit |
| Pricing `/pricing` | 🎨 🗑️ | Placeholder (8 lines) for Clerk-style membership plans |
| Navbar login button | 🎨 | No auth behind it |
| Wishlist | ⛔ | — |
| Customer registration, login, password reset, profile | ⛔ | — |
| Currency | ❌ | `$` hardcoded in many places, not only the env var (e.g. `$` in store orders table, "Actual Price ($)") |

### 4.2 Vendor ("store") panel — `/store/*`

| Feature | Status | Notes |
|---|---|---|
| Access guard | ❌ | `setIsSeller(true)` hardcoded |
| Vendor dashboard | 🧪 🗑️ | Dummy KPIs, repurposable layout |
| Add product | ⛔ | Submit handler empty. 4 image slots, name, description, MRP, price, generic categories (Clothing, Books…) |
| Manage products / toggle stock | 🧪 ⛔ | Dummy list; `toggleStock` empty |
| Store orders + status dropdown | 🧪 ⛔ | `updateOrderStatus` empty; statuses ORDER_PLACED → DELIVERED only |

**Repurpose:** Add-product form, product table, orders table + modal and dashboard cards move into the new single-store `/admin`.

### 4.3 Platform admin — `/admin/*`

| Feature | Status | Notes |
|---|---|---|
| Access guard | ❌ | `setIsAdmin(true)` hardcoded |
| Dashboard KPIs + area chart | 🧪 | `dummyAdminDashboardData`; chart component reusable |
| Stores list / approve stores | 🧪 ⛔ 🗑️ | Vendor approval; remove |
| Coupons list / add coupon | 🧪 ⛔ | `handleAddCoupon` empty; the UI is reusable |

### 4.4 Cross-cutting requirements (from brief) vs. current state

| Area | Status |
|---|---|
| Backend / service layer / validation / error handling | ⛔ |
| Database & migrations & seeds | ⛔ (schema sketch only) |
| Auth, sessions, password reset | ⛔ |
| RBAC & staff | ⛔ |
| Inventory, stock movements, IMEI/serials | ⛔ (only `inStock` boolean in schema) |
| Variants / SKUs / brands | ⛔ |
| Suppliers / purchase orders | ⛔ |
| Payments (Paystack/Monnify/transfer/POD) | ⛔ |
| Refunds / returns | ⛔ |
| Expenses / finance / P&L | ⛔ |
| Audit logs | ⛔ |
| Notifications (email/WhatsApp) | ⛔ |
| Delivery zones / Nigerian states | ⛔ |
| SEO (metadata, sitemap, robots, schema.org) | ⛔. Single static title "GoCart. - Shop smarter"; homepage is a `'use client'` page; product pages are client-rendered from Redux (poor crawlability) |
| Image optimisation | ❌ `images.unoptimized: true` |
| Tests | ⛔ |
| Deployment docs | ⛔ |

## 5. Code-quality observations

1. Almost every page is `'use client'`, including the homepage and product page. That's bad for SEO and LCP. The plan moves catalogue pages to Server Components that read the DB directly.
2. Money is modelled as `Float`. That's unsafe for accounting. The plan stores **integer kobo**.
3. `OrderItem` PK is `(orderId, productId)`, so the same product can't appear twice with different variants. This will be replaced.
4. `Rating.orderId` has no relation; `Order.coupon` is an untyped JSON blob; `Order.storeId` ties orders to vendors.
5. `User.id` has no default, and `image` is required. That's a Clerk-style shape. `email` isn't unique.
6. Client-computed totals (cart, coupon) would be trusted if wired as-is. All pricing must move to the server.
7. Hardcoded copy and generic categories (Clothing, Books, Food & Drink) are unsuitable for an electronics store.

## 6. What is worth preserving

- Visual system: Tailwind setup, colour palette, rounded pastel panels, `Hero.jsx` layout (spec requires keeping it), `Title`, `PageTitle`, `Counter`, `Loading`, `OrderItem`, `OrdersAreaChart`, Footer and Navbar structure.
- Admin shell: `AdminLayout`, `AdminSidebar`, `AdminNavbar`. These become the single back-office shell, gated by real RBAC.
- Store panel screens (add product, manage products, orders) are repurposed into back-office modules.
- Prisma + PostgreSQL choice: kept and implemented properly.

## 7. Inputs still needed from the owner

| Item | Needed for |
|---|---|
| **Jumia product-card screenshot** (referenced in brief, not supplied) | Phase 7 card design. The GoCart hero is available in the repo itself |
| Business details (registered name, address, phone, WhatsApp, CAC no. if any, opening hours) | Footer, invoices, LocalBusiness schema |
| Production domain | Canonical URLs, sitemap, Paystack callback URLs |
| PostgreSQL host choice (e.g. Neon, Supabase, Railway, own VPS) | Phase 6 migrations onward |
| Paystack / Monnify test keys | Live verification of payment flows (architecture is built without them) |
| Email provider (Resend, SMTP, Zoho…) and WhatsApp Business API access | Phase 9 |
| Object storage choice (Cloudinary, Cloudflare R2, S3) | Product image uploads |
| ICONIUM logo files | Branding |

## 8. Next step

Proceed to **Phase 2 (single-store architecture) + database baseline** as described in `DATABASE_PLAN.md` and `ARCHITECTURE.md`, starting with the decisions in ARCHITECTURE.md §9.
