# ICONIUM — Development progress

| # | Step | Status | Notes |
|---|---|---|---|
| 1 | Clone and verify repository | ✅ | `GreatStackDev/gocart` @ `8366667` |
| 2 | Technical audit | ✅ | `PROJECT_AUDIT.md`, `SECURITY_AUDIT.md` |
| 3 | Architecture | ✅ | `ARCHITECTURE.md` (as built) |
| 4 | Database plan | ✅ | `DATABASE_PLAN.md`; 38 tables, Drizzle migrations |
| 5 | Remove multi-vendor | ✅ | Vendor registration/approval/dashboards/shops/pricing removed; store panel screens folded into `/admin` |
| 6 | Migrations & seeds | ✅ | `drizzle/`, `scripts/migrate.mjs`, `scripts/seed.mjs` (base + demo) |
| 7 | Auth & permissions | ✅ | Staff sessions, 6 roles, 33 permissions, overrides, re-auth, login history |
| 8 | Product catalogue | ✅ | Products, variants, images, specs, categories, brands, SEO fields |
| 9 | Inventory & IMEI | ✅ | Reservations, ledger, weighted-average cost, adjustments, damage, IMEI registry |
| 10 | Suppliers & purchasing | ✅ | Suppliers, POs, receiving with IMEIs, payments, balances |
| 11 | Order management | ✅ | Full lifecycle, timeline, notes, cancellation, returns, refunds, invoices |
| 12 | Payment infrastructure | ✅ (scope changed) | Owner chose **bank transfer + receipt upload/WhatsApp** with staff confirmation; cash/POS/transfer for in-store. Paystack/Monnify intentionally not included |
| 13 | Customer management | ✅ | Auto-created from orders (by phone); history, lifetime spend, devices |
| 14 | Financial management | ✅ | Expenses, P&L (revenue ≠ profit), COGS from issued cost |
| 15 | Analytics & reports | ✅ | Dashboard KPIs and charts, period comparison, product performance, CSV export |
| 16 | Notifications | ✅ | In-app staff notifications (orders, receipts, low stock, reviews); optional SMTP email; WhatsApp handled via click-to-chat links |
| 17 | Storefront | ✅ | GoCart hero preserved with ICONIUM copy; Jumia-style cards; cart, checkout, order/payment page, tracking, wishlist |
| 18 | SEO | ✅ | Metadata, canonical, sitemap, robots, JSON-LD, noindex rules, image optimisation |
| 19 | Testing | ✅ | 27 automated tests (unit + PostgreSQL integration); browser end-to-end flow; API permission/CSRF/rate-limit checks; all admin screens load without errors |
| 20 | Deployment prep | ✅ | `vercel.json`, auto migrate+seed on Vercel build, `server.cjs` for cPanel, `.env.example`, `DEPLOYMENT_GUIDE.md` |

## Scope changes agreed with the owner (19 Dec 2026)
- Hosting on **Vercel** (NairaHost/cPanel supported as a fallback).
- **No online payment gateway**: bank transfer to a displayed account, receipt uploaded on the site and/or sent to the WhatsApp Business number, staff confirm.
- **No customer sign-up**: guest checkout, track by order number + phone; backend still records sales, inventory and analytics.
- Bank details and WhatsApp number shipped as **placeholders**, editable in Admin → Settings.

## Verification log (19 Dec 2026)
- `npm run build` ✅ · `npm test` ✅ 27/27 · `npm audit --omit=dev` ✅ 0 vulnerabilities
- E2E (Chrome): product → buy now → checkout (Lagos) → order page → receipt upload → admin sign-in → confirm payment → ship with IMEI → customer sees *Paid* + tracking ✅
- API: 10 POS sales incl. 3 phones by IMEI; unknown IMEI rejected; PO received into stock; Sales Rep blocked from P&L/expenses/staff/settings/audit and price overrides; cost hidden; anonymous 401; cross-site POST 403; repeated failed logins → 429 ✅
- Found and fixed during testing: product sort SQL alias; unpaid-order status message; uploads not served after build on cPanel; coupon form server→client function; mobile card badge overlap; display rounding.

## Known limitations / next ideas
- Online payment (Paystack/Monnify) and automatic bank-alert matching: not included by choice.
- WhatsApp Business API (automatic messages): not included; current flow uses wa.me links.
- Landed-cost allocation (shipping on POs) isn't spread into unit cost; shipping is tracked in the PO total and supplier balance.
- Product photos for phones are generated placeholders. Replace them with real photos.
