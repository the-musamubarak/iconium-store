# ICONIUM — Deployment guide

Two supported setups:

- **Option A — Vercel (recommended):** the website and backend run on Vercel, the database on Neon, and files in Vercel Blob. Everything is managed from the Vercel dashboard.
- **Option B — NairaHost (cPanel Node.js) or any VPS:** the app runs on your hosting, the database stays on Neon (or any PostgreSQL), and files are saved on the server's disk.

> **Vercel plan:** Vercel's free Hobby plan is for non-commercial use only. You can build and test on Hobby, but switch the project to **Pro** before taking real orders.

---

## Option A — Vercel + Neon + Vercel Blob

### 1. Put the code on GitHub
1. Unzip the project. Open a terminal in the folder.
2. Create a **private** GitHub repository (e.g. `iconium-store`) and push:
   ```bash
   git init && git add . && git commit -m "ICONIUM initial"
   git branch -M main
   git remote add origin https://github.com/<your-username>/iconium-store.git
   git push -u origin main
   ```
   `.env.local` is ignored by Git automatically, so your secrets stay on your computer.

### 2. Create the Vercel project
1. vercel.com → **Add New → Project** → import the repository. Framework: **Next.js** (auto-detected).
2. Don't deploy yet. First open **Storage**:
   - **Create Database → Neon (Postgres)**. Pick region **AWS eu-central-1 (Frankfurt)**. It's the closest to Nigeria and matches the app's `fra1` region in `vercel.json`. Connect it to the project. Vercel adds `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and others automatically.
   - **Create → Blob** store, connect it. This adds `BLOB_READ_WRITE_TOKEN`. It's required for product photos and payment receipts.
3. **Settings → Environment Variables**. Add these, copying the values from your `.env.local`:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SITE_URL` | `https://your-project.vercel.app` (later your real domain) |
   | `CRON_SECRET` | the long random value from `.env.local` |
   | `SEED_OWNER_EMAIL` | the email you'll sign in with |
   | `SEED_OWNER_PASSWORD` | a strong password (10+ characters, letters and numbers) |
   | `SEED_OWNER_NAME` | your name |
   | `SEED_DEMO` | `true` to load the 25 sample products, or `false` for an empty shop |
   | `SMTP_*`, `EMAIL_FROM` | optional, for email notifications |
   | `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_META_PIXEL_ID`, `GOOGLE_SITE_VERIFICATION` | optional |

### 3. Deploy
Click **Deploy**. The build command `npm run vercel-build` does three things:
1. applies the database migrations (`drizzle/*.sql`),
2. seeds roles and permissions, the owner account, Nigerian delivery zones, categories, brands and expense categories (plus demo products if `SEED_DEMO=true`),
3. builds the site.

It's safe on every deploy: migrations run once, and seeding never overwrites existing data.

### 4. First sign-in
1. Open `https://your-project.vercel.app/admin` and sign in with `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD`.
2. Go to **Admin → Store settings** and replace the **placeholder bank details and WhatsApp number** with your real ones. A red banner reminds you until you do.
3. Review **Delivery zones** (fees and free-delivery thresholds) and **Coupons**.
4. If you loaded demo products: archive them, or edit them with your real photos, prices and stock.
5. Optional: delete `SEED_OWNER_PASSWORD` from the Vercel variables now that the account exists.

### 5. Your domain
**Settings → Domains → Add** (e.g. `iconium.ng`, `www.iconium.ng`). Follow Vercel's DNS instructions at your registrar (Whogohost, NairaHost, Qservers…). SSL is issued automatically. Then update `NEXT_PUBLIC_SITE_URL` to `https://www.iconium.ng` and redeploy.

### 6. Scheduled job
`vercel.json` runs `/api/v1/cron/release-reservations` daily, which is the most Hobby allows. Expired unpaid orders are also released whenever someone checks out or opens the admin orders/dashboard, so stock never stays locked for long. On Pro you can change the schedule to hourly (`0 * * * *`).

---

## Option B — NairaHost (cPanel "Setup Node.js App") or a VPS

**Requirements:** a hosting plan with **Node.js 20 or newer** (cPanel → *Setup Node.js App*), SSH or Terminal access, and about 1 GB of RAM to build. Many shared plans can't run `next build`. If yours can't, build on your computer and upload the result (step 3b).

### 1. Database
Use **Neon** (free tier, works from any host): create a project in region `eu-central-1` and copy the connection string. Or use a PostgreSQL database if your plan includes one. MySQL is **not** supported.

### 2. Upload the project
Upload the unzipped project (without `node_modules`) to e.g. `~/iconium`. Create `~/iconium/.env.local` (start from the one in the zip) and set:
```
DATABASE_URL=postgresql://...neon.tech/neondb?sslmode=require
DATABASE_URL_UNPOOLED=postgresql://...neon.tech/neondb?sslmode=require
NEXT_PUBLIC_SITE_URL=https://www.your-domain.ng
UPLOAD_DIR=storage/uploads
BLOB_READ_WRITE_TOKEN=        # leave empty on cPanel
```

### 3. Install, migrate, seed, build
```bash
cd ~/iconium
npm ci
npm run db:migrate
npm run db:seed          # or: npm run db:seed:demo  (adds sample products)
npm run build
```
**3b. If the build fails for lack of memory:** run `npm ci && npm run build` on your own computer (with the same `.env.local`), then upload the generated `.next` folder to the server.

### 4. Create the Node.js app in cPanel
cPanel → **Setup Node.js App → Create Application**
- Node.js version: **20+**
- Application mode: **Production**
- Application root: `iconium`
- Application URL: your domain
- Application startup file: **`server.cjs`**
- Add environment variables: the same as `.env.local` (or keep them in `.env.local`, which the app reads)

Click **Run NPM Install** (if you didn't run `npm ci`), then **Restart**. Open your domain.

### 5. SSL and scheduled job
- cPanel → **SSL/TLS Status → Run AutoSSL** (free Let's Encrypt). Session cookies require HTTPS in production.
- cPanel → **Cron Jobs** → every hour:
  `curl -s -H "Authorization: Bearer YOUR_CRON_SECRET" https://www.your-domain.ng/api/v1/cron/release-reservations > /dev/null`

### 6. Uploaded files
On cPanel, product photos and receipts are saved in `storage/uploads` inside the app folder. Include that folder in your hosting backups.

### VPS (Ubuntu) quick version
```bash
sudo apt install -y nodejs npm nginx   # Node 20+ recommended via nodesource
npm ci && npm run db:migrate && npm run db:seed && npm run build
npx pm2 start server.cjs --name iconium && npx pm2 save
# nginx: proxy_pass http://127.0.0.1:3000; then certbot --nginx for SSL
```

---

## Paystack online payments (optional)

Bank transfer works without this. To also accept card / bank transfer / USSD through Paystack:

1. Create a Paystack business account at paystack.com (you can test before your business is verified).
2. **Testing:** Dashboard → Settings → API Keys & Webhooks → copy the **Test Secret Key** (`sk_test_...`) into `PAYSTACK_SECRET_KEY` in `.env.local`, restart the app. Checkout now shows "Pay now (Paystack)" with a TEST MODE badge.
3. Pay with Paystack's test card **4084 0840 8408 4081**, any future expiry, CVV **408**, PIN **0000**, OTP **123456**. Nothing is charged.
4. **Webhook:** in the same dashboard page set the Test Webhook URL to `https://YOUR-DOMAIN/api/v1/webhooks/paystack`. It confirms payments even if the customer closes the browser before returning. (On your own computer Paystack can't reach `localhost`, so the return-to-site check confirms payments instead.)
5. **Going live:** once Paystack verifies the business, swap in the **Live Secret Key** (`sk_live_...`), set the Live Webhook URL, and place one small real order.

How it works: the order is created first (with name, phone, address), Paystack only takes the payment. The server verifies every payment with Paystack's API, checks the amount matches the order exactly, and only then marks it paid. Mismatches or double payments are never applied automatically: staff get a "needs attention" notification instead. Refunds for Paystack payments are made in the Paystack dashboard, then recorded on the order with **Record refund**.

## Updating the site later
- **Vercel:** push to GitHub and Vercel redeploys (migrations run automatically).
- **cPanel/VPS:** upload changes → `npm ci && npm run db:migrate && npm run build` → restart the app.

**Changing the database schema:** edit `lib/server/db/schema.js` → `npm run db:generate` (creates a new SQL file in `drizzle/`) → review it → commit. Never edit old migration files.

## Backups and recovery
- **Neon:** point-in-time restore is built in (the retention window depends on your plan). Before big changes, create a **branch** in Neon as a snapshot.
- **Weekly export** (keep off-site):
  `pg_dump "$DATABASE_URL_UNPOOLED" --no-owner -Fc -f iconium-$(date +%F).dump`
- **Restore:** `pg_restore --no-owner -d "$NEW_DATABASE_URL" iconium-YYYY-MM-DD.dump`
- **Files:** Vercel Blob is durable. On cPanel, back up `storage/uploads`.
- The audit log and stock ledger can't be changed by anyone, so a restore never silently loses history.

## Monitoring and logs
- **Vercel → Logs** shows every API error (the app logs unexpected errors as `[api] unhandled error`).
- **Health check:** `GET /api/v1/health` returns `{ ok: true, db: "up" }`. Point a free uptime monitor (UptimeRobot, Better Stack) at it.
- **Emails:** every email attempt is stored in the `email_log` table (`SENT`, `FAILED` or `SKIPPED_NO_PROVIDER`).
- **Staff activity:** Admin → Audit log.

## Pre-launch checklist
- [ ] Real bank details and WhatsApp number saved in Admin → Settings
- [ ] Demo products archived or replaced; real stock received (IMEIs for phones)
- [ ] Delivery fees reviewed for every zone
- [ ] Owner password changed; each staff member has their own account and role
- [ ] Domain connected with HTTPS; `NEXT_PUBLIC_SITE_URL` updated
- [ ] Vercel plan upgraded to Pro (commercial use)
- [ ] Google Search Console verified, sitemap `https://your-domain/sitemap.xml` submitted
- [ ] A test order placed, receipt uploaded, confirmed and dispatched end to end
