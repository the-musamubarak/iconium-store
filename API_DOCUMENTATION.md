# ICONIUM — API documentation

Base path: `/api/v1`. All endpoints speak JSON (except file uploads, which use `multipart/form-data`, and the CSV export).

## Conventions

**Success**
```json
{ "success": true, "data": { ... } }
```
**Error**
```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "customerPhone: Enter a valid Nigerian phone number", "details": [{ "path": "customerPhone", "message": "..." }] } }
```

| HTTP | `error.code` examples | Meaning |
|---|---|---|
| 400 | `BAD_REQUEST`, `IMEI_REQUIRED`, `BAD_JSON` | Request can't be processed as sent |
| 401 | `UNAUTHORIZED`, `INVALID_LOGIN`, `REAUTH_REQUIRED` | Sign in, or re-enter password for a sensitive action |
| 403 | `FORBIDDEN`, `PASSWORD_CHANGE_REQUIRED`, `BAD_ORIGIN` | No permission / must change temporary password / cross-site request |
| 404 | `NOT_FOUND` | Record doesn't exist |
| 409 | `CONFLICT`, `CART_CHANGED`, `COUPON_INVALID`, `DUPLICATE`, `CONSTRAINT` | Business rule prevented the change (e.g. stock changed, IMEI already registered) |
| 422 | `VALIDATION_ERROR` | Input failed validation (see `details`) |
| 429 | `RATE_LIMITED` | Too many attempts |

- **Money** is always integer **kobo** (`₦1 = 100`). `priceKobo: 18500000` = ₦185,000.
- **Auth**: staff sign in with `POST /auth/login`; the session is an `HttpOnly`, `Secure`, `SameSite=Lax` cookie. Every admin endpoint checks the permission listed below **on the server**.
- **CSRF**: state-changing requests from a browser must come from the same origin (checked via the `Origin` header).
- **Sensitive actions** (staff, roles, settings, refunds) return `401 REAUTH_REQUIRED` if the password wasn't confirmed in the last 15 minutes. Call `POST /auth/reauth` with `{ password }` and retry. The admin UI does this automatically.
- **Idempotency**: send an `Idempotency-Key` header to `POST /checkout`. Retries with the same key return the same order instead of creating a duplicate.
- **Pagination**: list endpoints accept `page` and return `{ items, total, page, perPage, pages }`.

## Key flows

### Customer checkout (bank transfer + receipt)
1. `POST /cart/price` `{ items: [{ variantId }] }` → current prices & stock.
2. `POST /checkout/quote` `{ items: [{ variantId, quantity }], deliveryMethod: "DELIVERY"|"PICKUP", shipState: "LA", couponCode? }` → subtotal, discount, delivery fee, total.
3. `POST /checkout` (header `Idempotency-Key`) with customer details → `{ number: "ICN-2026-000123", accessToken }`. Stock is **reserved** for `reservationHours` (Admin → Settings).
4. Customer opens `/order/{number}?t={accessToken}`, transfers money, then either `POST /orders/{number}/receipt` (multipart: `file`, `token`, `senderName?`) or sends the receipt on WhatsApp.
5. Staff verify the money in the bank, then `POST /admin/orders/{id}/confirm-payment` `{ amountKobo, method, reference?, receiptId? }`. Only this step marks an order **paid**; nothing on the customer side can.
6. Staff dispatch: `POST /admin/orders/{id}/status` `{ status: "SHIPPED", trackingRef?, serials: { "<orderItemId>": ["<IMEI>"] } }`. Stock is issued, IMEIs become `SOLD` and are linked to the customer, cost is captured for profit reports.

Unpaid reservations expire automatically. They're released on every checkout, every admin orders/dashboard view, and by the daily cron `GET /cron/release-reservations` (`Authorization: Bearer $CRON_SECRET`).

### In-store sale
`POST /admin/pos` `{ items: [{ variantId, quantity, serials?: [IMEI], unitPriceKobo? }], paymentMethod: "CASH"|"POS"|"BANK_TRANSFER"|"OTHER", customerName?, customerPhone?, discountKobo? }`. The order is created as paid and delivered, and stock is issued immediately. Price overrides and discounts require `products.update`.

## Endpoint reference

| Method | Endpoint | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/admin/audit` | staff: `audit.view` |  |
| PUT | `/api/v1/admin/brands/{id}` | staff: `catalog.manage` |  |
| GET | `/api/v1/admin/brands` | staff: `products.view` |  |
| POST | `/api/v1/admin/brands` | staff: `catalog.manage` |  |
| PUT | `/api/v1/admin/categories/{id}` | staff: `catalog.manage` |  |
| GET | `/api/v1/admin/categories` | staff: `products.view` |  |
| POST | `/api/v1/admin/categories` | staff: `catalog.manage` |  |
| PUT | `/api/v1/admin/coupons/{id}` | staff: `coupons.manage` |  |
| GET | `/api/v1/admin/coupons` | staff: `coupons.manage` |  |
| POST | `/api/v1/admin/coupons` | staff: `coupons.manage` |  |
| GET | `/api/v1/admin/customers/{id}` | staff: `customers.view` |  |
| PUT | `/api/v1/admin/customers/{id}` | staff: `customers.manage` |  |
| GET | `/api/v1/admin/customers` | staff: `customers.view` |  |
| PUT | `/api/v1/admin/delivery-zones/{id}` | staff: `delivery.manage` |  |
| GET | `/api/v1/admin/delivery-zones` | staff: `delivery.manage` |  |
| POST | `/api/v1/admin/delivery-zones` | staff: `delivery.manage` |  |
| GET | `/api/v1/admin/expense-categories` | staff: `expenses.manage` |  |
| POST | `/api/v1/admin/expense-categories` | staff: `expenses.manage` |  |
| PUT | `/api/v1/admin/expenses/{id}` | staff: `expenses.manage` |  |
| DELETE | `/api/v1/admin/expenses/{id}` | staff: `expenses.manage` |  |
| GET | `/api/v1/admin/expenses` | staff: `finance.view` |  |
| POST | `/api/v1/admin/expenses` | staff: `expenses.manage` |  |
| POST | `/api/v1/admin/inventory/adjust` | staff: `inventory.adjust` |  |
| GET | `/api/v1/admin/inventory/movements` | staff: `inventory.view` |  |
| POST | `/api/v1/admin/inventory/receive` | staff: `inventory.receive` |  |
| GET | `/api/v1/admin/inventory` | staff: `inventory.view` |  |
| POST | `/api/v1/admin/notifications/read` | staff (signed in) |  |
| GET | `/api/v1/admin/notifications` | staff (signed in) |  |
| POST | `/api/v1/admin/orders/{id}/cancel` | staff: `orders.cancel` |  |
| POST | `/api/v1/admin/orders/{id}/confirm-payment` | staff: `orders.confirm_payment` |  |
| POST | `/api/v1/admin/orders/{id}/notes` | staff: `orders.view` |  |
| POST | `/api/v1/admin/orders/{id}/receipts/{receiptId}/reject` | staff: `orders.confirm_payment` |  |
| POST | `/api/v1/admin/orders/{id}/refund` | staff: `orders.refund` | password re-confirmation |
| POST | `/api/v1/admin/orders/{id}/return` | staff: `orders.refund` |  |
| GET | `/api/v1/admin/orders/{id}` | staff: `orders.view` |  |
| POST | `/api/v1/admin/orders/{id}/status` | staff: `orders.update` |  |
| GET | `/api/v1/admin/orders` | staff: `orders.view` |  |
| POST | `/api/v1/admin/pos` | staff: `pos.sell` |  |
| GET | `/api/v1/admin/products/{id}` | staff: `products.view` |  |
| PUT | `/api/v1/admin/products/{id}` | staff: `products.update` |  |
| PATCH | `/api/v1/admin/products/{id}` | staff: `products.update` |  |
| GET | `/api/v1/admin/products` | staff: `products.view` |  |
| POST | `/api/v1/admin/products` | staff: `products.create` |  |
| POST | `/api/v1/admin/purchase-orders/{id}/receive` | staff: `purchasing.manage` |  |
| GET | `/api/v1/admin/purchase-orders/{id}` | staff: `suppliers.view` |  |
| PUT | `/api/v1/admin/purchase-orders/{id}` | staff: `purchasing.manage` |  |
| POST | `/api/v1/admin/purchase-orders/{id}/status` | staff: `purchasing.manage` |  |
| GET | `/api/v1/admin/purchase-orders` | staff: `suppliers.view` |  |
| POST | `/api/v1/admin/purchase-orders` | staff: `purchasing.manage` |  |
| GET | `/api/v1/admin/reports/dashboard` | staff: `dashboard.view` |  |
| GET | `/api/v1/admin/reports/pnl` | staff: `finance.view` |  |
| GET | `/api/v1/admin/reports/products` | staff: `reports.view` |  |
| GET | `/api/v1/admin/reports/sales-csv` | staff: `reports.view` | GET /api/v1/admin/reports/sales-csv?from=YYYY-MM-DD&to=YYYY-MM-DD -> CSV download |
| PATCH | `/api/v1/admin/reviews/{id}` | staff: `reviews.manage` |  |
| GET | `/api/v1/admin/reviews` | staff: `reviews.manage` |  |
| PUT | `/api/v1/admin/roles/{id}` | staff: `staff.manage` | password re-confirmation |
| GET | `/api/v1/admin/roles` | staff: `staff.view` |  |
| PATCH | `/api/v1/admin/serials/{id}` | staff: `imei.manage` |  |
| GET | `/api/v1/admin/serials/available` | staff: `imei.view` | GET ?variantIds=a,b,c -> AVAILABLE IMEI units for those variants |
| GET | `/api/v1/admin/serials` | staff: `imei.view` |  |
| GET | `/api/v1/admin/settings` | staff: `settings.manage` |  |
| PUT | `/api/v1/admin/settings` | staff: `settings.manage` | password re-confirmation |
| POST | `/api/v1/admin/staff/{id}/password` | staff: `staff.manage` | password re-confirmation |
| GET | `/api/v1/admin/staff/{id}` | staff: `staff.view` |  |
| PUT | `/api/v1/admin/staff/{id}` | staff: `staff.manage` | password re-confirmation |
| GET | `/api/v1/admin/staff` | staff: `staff.view` |  |
| POST | `/api/v1/admin/staff` | staff: `staff.manage` | password re-confirmation |
| POST | `/api/v1/admin/suppliers/{id}/payments` | staff: `supplier_payments.manage` |  |
| GET | `/api/v1/admin/suppliers/{id}` | staff: `suppliers.view` |  |
| PUT | `/api/v1/admin/suppliers/{id}` | staff: `suppliers.manage` |  |
| GET | `/api/v1/admin/suppliers` | staff: `suppliers.view` |  |
| POST | `/api/v1/admin/suppliers` | staff: `suppliers.manage` |  |
| POST | `/api/v1/admin/uploads` | staff: `products.view` | POST multipart: file (+ folder=products|brands|categories|expenses). Returns { url }. |
| GET | `/api/v1/admin/variants/search` | staff: `products.view` |  |
| POST | `/api/v1/auth/change-password` | staff (signed in) |  |
| POST | `/api/v1/auth/login` | public | rate-limited |
| POST | `/api/v1/auth/logout` | public |  |
| GET | `/api/v1/auth/me` | public |  |
| POST | `/api/v1/auth/reauth` | staff (signed in) | rate-limited; Re-enter password before sensitive actions (staff management, settings, refunds). |
| POST | `/api/v1/cart/price` | public | POST /api/v1/cart/price { items: [{ variantId }] } -> current prices & stock from the database |
| POST | `/api/v1/checkout/quote` | public |  |
| POST | `/api/v1/checkout` | public | rate-limited; POST /api/v1/checkout — creates the order, reserves stock, returns { number, accessToken }. Send an Idempotency-Key header. |
| GET | `/api/v1/cron/release-reservations` | cron secret | Called by Vercel Cron (see vercel.json) or any external cron with header Authorization: Bearer <CRON_SECRET>. |
| GET | `/api/v1/delivery-zones` | public |  |
| GET | `/api/v1/health` | public |  |
| POST | `/api/v1/newsletter` | public | rate-limited |
| POST | `/api/v1/orders/{number}/receipt` | public | rate-limited; POST multipart/form-data: file, token, senderName (optional) |
| POST | `/api/v1/orders/{number}/reviews` | public | rate-limited |
| GET | `/api/v1/orders/{number}` | public | GET /api/v1/orders/ICN-2026-000001?t=<accessToken> |
| POST | `/api/v1/orders/track` | public | rate-limited; POST { number, phone } -> order status (requires the phone number used at checkout) |
| GET | `/api/v1/products/{slug}` | public |  |
| GET | `/api/v1/products` | public | GET /api/v1/products?q=&category=&brand=&min=&max=&sort=&page=&perPage=&inStock=1 |

## Paystack endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/v1/orders/:number/paystack` | order token | Body `{ token, email? }`. Starts a Paystack payment for the order balance and returns `{ authorizationUrl, reference }`. The reference is `<order number>-<6 hex>` |
| POST | `/api/v1/orders/:number/paystack/verify` | order token | Body `{ token, reference }`. Called when Paystack redirects the customer back; verifies with Paystack and marks the order paid. Returns `{ status: success \| failed \| abandoned \| pending \| problem }` |
| POST | `/api/v1/webhooks/paystack` | `x-paystack-signature` (HMAC-SHA512) | Paystack `charge.success` events. Idempotent with the verify endpoint |

`POST /api/v1/checkout` also accepts `paymentMethod: "BANK_TRANSFER" | "PAYSTACK"` (email is required for PAYSTACK).
Staff get a `PAID` notification (popup + sound in the admin) whenever an order becomes fully paid, and `PAYMENT_PROBLEM` if a Paystack payment can't be applied automatically.
