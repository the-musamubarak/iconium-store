# ICONIUM — Database (as built)

**Engine:** PostgreSQL 15+ (Neon in production). **ORM:** Drizzle. **Schema:** `lib/server/db/schema.js`. **Migrations:** `drizzle/0000_init.sql`, `drizzle/0001_audit_immutable.sql`.
**Money:** integer kobo in `bigint` columns. **IDs:** UUID v4. **Timestamps:** `timestamptz`; reports use Africa/Lagos dates.

## Migration policy
- GoCart had no database or migration history, so `0000_init` is a clean baseline. No data was at risk.
- From now on: edit `schema.js` → `npm run db:generate` → review the SQL → commit → `npm run db:migrate` (or let `vercel-build` run it).
- Destructive changes follow **expand → backfill → contract** across separate releases. Applied migration files are never edited.
- Rollback = forward-fix migration, or Neon point-in-time restore/branch (see DEPLOYMENT_GUIDE.md).

## Tables (38)

| Area | Tables |
|---|---|
| Access | `roles`, `role_permissions`, `users`, `user_permission_overrides`, `sessions`, `login_events` |
| Customers | `customers` (unique normalised phone; address fields; one shared "walk-in" record for anonymous in-store sales) |
| Catalogue | `categories` (nestable), `brands`, `products` (type PHONE/ACCESSORY/OTHER, status, specs JSONB, warranty, SEO fields, flags), `product_variants` (unique SKU, attributes JSONB, price/old price/avg cost, tracking QUANTITY/SERIALIZED, `on_hand`/`reserved`/`damaged`, low-stock threshold), `product_images` |
| Inventory | `stock_movements` (append-only ledger: OPENING, RECEIPT, SALE, RETURN, ADJUSTMENT_IN/OUT, DAMAGE, with unit cost and reference), `serial_units` (IMEI1/IMEI2/serial unique, status AVAILABLE/RESERVED/SOLD/RETURNED/DAMAGED, cost, source PO, order/customer link) |
| Purchasing | `suppliers`, `purchase_orders` (PO-YYYY-NNNNNN), `purchase_order_items`, `supplier_payments` |
| Sales | `orders` (ICN-YYYY-NNNNNN, access token, channel, status, payment status/method, money snapshot, customer + address snapshot, delivery zone, idempotency key, reservation expiry), `order_items` (name/SKU/price snapshots, unit cost at issue, returned qty), `order_events` (timeline; public or internal), `payment_receipts`, `payments`, `refunds`, `returns`, `reviews` (one per order + product) |
| Marketing & delivery | `coupons` (percent/fixed, min order, cap, window, usage limit, banner flag), `delivery_zones` (state list, fee, free threshold, ETA) |
| Finance | `expense_categories`, `expenses` |
| System | `settings` (store settings JSON incl. bank details & WhatsApp), `notifications`, `notification_reads`, `email_log`, `audit_logs` (append-only), `counters` (gap-free yearly numbers), `subscribers`, `rate_limits` |

## Integrity rules enforced by the database
- **Unique:** user email; product slug; variant SKU; IMEI1, IMEI2 and serial number; order number; idempotency key; coupon code; review per (order, product); counters per (key, year).
- **CHECK:** stock can't go negative and reserved ≤ on hand; money non-negative; payments, refunds and expenses > 0; PO received ≤ ordered; returned ≤ sold; rating 1–5; every serial unit has an IMEI or serial number.
- **Triggers:** `audit_logs` and `stock_movements` reject UPDATE and DELETE (`0001_audit_immutable.sql`).
- **Foreign keys** on every relation; history rows keep snapshots (product name, SKU, price) so later edits don't rewrite old orders.

## Critical transactions (`lib/server/services`)
| Operation | Guarantees |
|---|---|
| Checkout | Idempotency key check → lock variant rows in id order (`FOR UPDATE`) → re-price from DB → check availability → reserve → coupon usage incremented with a limit guard → order + items + event + notification, all in one transaction |
| Confirm payment | Lock order → reject if already paid → amount ≤ balance → payment row → status update; reopening an expired order re-reserves stock or fails safely |
| Dispatch | Lock variants and the chosen IMEI units → units must be AVAILABLE for that exact variant → SOLD + linked to customer → SALE movements with unit cost → reserved and on-hand decremented |
| In-store sale | Same as checkout + dispatch in one transaction (no reservation) |
| Receive stock / PO | Lock variant → validate & dedupe IMEIs (Luhn, DB uniqueness) → weighted-average cost → serial units + RECEIPT movements → PO quantities/status |
| Return / refund | Returned qty ≤ sold; IMEI back to AVAILABLE or DAMAGED; refunds ≤ amount paid; statuses updated |

## Seed data
`npm run db:seed`: 6 roles with permissions, owner account (from env), store settings with **placeholder** bank/WhatsApp, 5 Nigerian delivery zones covering all 36 states + FCT, 9 categories with SEO copy, 10 brands, 10 expense categories.
`npm run db:seed:demo` (or `SEED_DEMO=true`): also 25 sample products, 28 variants, stock, and test IMEIs starting `35999…` (not real devices), plus the coupon `WELCOME5`. No real customer data is ever seeded.
