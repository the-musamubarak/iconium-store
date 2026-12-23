# ICONIUM — Security audit

**Baseline:** GoCart commit `8366667` (audited 19 Dec 2026). **Re-assessed:** after the ICONIUM build (19 Dec 2026).
**Method:** source review, production build, automated tests (27), browser end-to-end test, API permission tests, `npm audit`.

## 1. Baseline findings → status

| # | Severity | Finding in original GoCart | Status | How it was fixed |
|---|---|---|---|---|
| S1 | Critical | No auth: `/admin` and `/store` open to anyone (hardcoded `setIsAdmin(true)`) | ✅ Fixed | Session auth; every admin page (`requireStaffPage`) and API route (`route({ permission })`) checks permissions server-side; middleware redirect is extra only. Verified: anonymous → 401, Sales Rep → 403 on finance/staff/settings/audit |
| S2 | Critical | Next.js 15.3.5 with known advisories | ✅ Fixed | Upgraded to Next 15.5.31; `postcss` override; zod 4. `npm audit --omit=dev` → **0 vulnerabilities** |
| S3 | High | Vulnerable transitive packages | ✅ Fixed (prod) | Remaining advisories are only in dev tools (`drizzle-kit`'s esbuild, `tar`) that never ship or run in production |
| S4 | High | Prices and coupon maths computed in the browser | ✅ Fixed | Server re-prices every cart, quote, checkout and POS sale from the DB; client sends only variant IDs and quantities |
| S5 | High | No payment verification | ✅ By design | Orders become PAID only via staff `confirm-payment` (permission `orders.confirm_payment`, audited); the UI warns staff to verify in the bank app, not from screenshots |
| S6 | Medium | Money as Float | ✅ Fixed | Integer kobo in `bigint` |
| S7 | Medium | No input validation | ✅ Fixed | Zod schemas on every API body; DB CHECK/UNIQUE constraints as a second line |
| S8 | Medium | No safe upload handling | ✅ Fixed | 4 MB limit, magic-byte sniffing (JPG/PNG/WEBP/PDF only), random names, no user-controlled paths; local files served by a path-safe route (traversal tested → 404) |
| S9 | Medium | No security headers | ✅ Fixed | CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy; admin `no-store` + `noindex` |
| S10 | Low | Hardcoded promo code | ✅ Fixed | Banner reads public coupons from the DB |
| S11 | Low | Build depended on Google Fonts | ✅ Fixed | Self-hosted Outfit font |

## 2. Controls in place

**Authentication:** scrypt (N=32768) password hashes; 256-bit random session tokens stored only as SHA-256; `HttpOnly`, `Secure`, `SameSite=Lax` cookie (`__Host-` prefix in production); 7-day expiry; sessions revoked on password change, role change or suspension; generic login errors with a dummy hash for unknown emails (timing); login rate limits (40/15 min per IP, 8 *failed*/15 min per email); temporary passwords must be changed at first sign-in; password policy of 10+ characters with letters and digits; re-authentication within 15 minutes for staff/role/settings/refund actions.

**Authorization:** deny-by-default permission checks on server pages and API routes; owners can't be demoted, suspended or deleted if they're the last owner; staff can't change their own role or status; only owners grant owner, staff or settings rights; cost and profit fields stripped from responses without `finance.view`; price overrides and discounts in POS need `products.update`.

**CSRF:** SameSite cookies + Origin check on every non-GET API request (cross-site POST verified → 403).

**Injection/XSS:** all SQL through Drizzle parameterised queries (no string-built SQL with user input; LIKE wildcards escaped); React escaping; JSON-LD serialised with `<` escaped; no `dangerouslySetInnerHTML` with user content.

**Business integrity:** row locks for stock and IMEI allocation; idempotent checkout (`Idempotency-Key`); unique constraints on IMEIs, SKUs and order numbers; refunds ≤ paid; payments ≤ balance; append-only audit log and stock ledger (DB triggers).

**Abuse protection:** rate limits on checkout, receipt upload, order tracking, reviews and newsletter; honeypot field on checkout; customer order pages need an unguessable 192-bit token, or order number + phone.

**Privacy (NDPA 2023):** minimal personal data (name, phone, optional email, address); privacy policy page; receipts stored under random URLs; no card data handled at all.

**Secrets:** only in environment variables; `.env*.local` git-ignored; no secrets in the client bundle (only `NEXT_PUBLIC_*` IDs).

## 3. Residual risks and recommendations
1. **Fake transfer receipts** are a business risk, not a technical one. Always confirm against the bank app or statement before clicking *Confirm payment*. Consider adding Paystack/Monnify later for automatic verification; the payment service is isolated, so this is straightforward.
2. **Receipt and photo URLs** are public but unguessable (Vercel Blob/random names). Don't share them publicly.
3. **Supplier bank details** are stored in plain text, visible only to staff with supplier permissions. Encrypt them at application level if the team grows.
4. **Sessions** last 7 days. Shorten this if shared computers are used in the shop, and always sign out.
5. Enable **2FA on Vercel, Neon, GitHub and the email account**. Those accounts control the business.
6. Run `npm audit` monthly and keep Next.js patched.
