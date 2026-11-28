# GAPS: what is missing for a general-purpose commerce product

Audit date: 2026-11-26. Companion to [AUDIT.md](AUDIT.md) and [THEMEABILITY.md](THEMEABILITY.md).

The question here is: what would have to exist before this could be sold to *any* business, not just the one medical-supply shop in Nepal it was written for. Estimates are in developer-days for one experienced full-stack developer who knows the codebase, and include writing tests for the new work. They are rough (±50%) and assume the security fixes in AUDIT.md §8 are done first. That work is listed here as item 0 because nothing else is worth doing on top of it until it is.

## Summary

| # | Gap | Today | Effort (days) |
|---|---|---|---|
| 0 | Fix the security and correctness defects in AUDIT.md §8 | 6 critical/high defects confirmed live | 6–8 |
| 1 | Payment gateways | None. A static Fonepay QR image and a screenshot upload | 10–15 |
| 2 | Cloud file storage | Local disk, three separate multer configs, one hard-coded `/var/www` path | 3–4 |
| 3 | SMS | None (the requirements in `details.txt` ask for it) | 2–3 |
| 4 | Tests | Zero test files; `npm test` exits 1 | 12–15 for a useful baseline |
| 5 | Multi-currency | "Rs." hard-coded in 36 files / 124 places; no currency field anywhere | 4–6 |
| 6 | Tax / VAT rules | None. Order total = Σ(price × qty) + 100 | 4–6 |
| 7 | Shipping rules | Flat Rs 100, hard-coded in two places (server and client) | 4–5 |
| 8 | Setup wizard for a new client | None. A fresh install cannot log in and the admin homepage editor returns 500 | 5–7 |
| 9 | Seed / demo data | None. Two admin-creation scripts only | 2–3 |
| 10 | Buyer documentation | Docs describe a different deployment (dentalkartnepal) and stale APIs | 4–5 |
| 11 | Licence terms | None. No LICENSE file; backend `package.json` says ISC; third-party images hot-linked | 1–2 (+ legal review) |
| 12 | SEO | Client-rendered SPA, one static `<title>`, no sitemap, no robots.txt, no SSR | 6–10 |
| 13 | Accessibility | Not audited by the authors; no a11y lint; many icon-only buttons | 5–8 |
| 14 | Backups | None in code or docs | 2–3 |
| 15 | Themeability ("edit one config file") | See THEMEABILITY.md | 8–12 |
| | **Total** | | **≈ 78–112 days** |

## Detail

### 0. Defects to fix first (6–8 days)
Listed and ranked in AUDIT.md §8. In short: vendor login ignores `isLoginAllowed`. Vendors can approve themselves through `PUT /api/vendors/profile`. Blocked users keep full access. Customers can upload HTML that is served from the API origin. An unauthenticated route sends email to any address. Product slugs change on every save. Checkout crashes on unlinked flash deals. Flash-deal prices are never charged. Every review error path returns 500. A fresh install cannot log in without an undocumented env var. Add rate limiting, helmet, a CORS allow-list and an upload allow-list.

### 1. Payment gateways (10–15 days)
Today `paymentMethod` is `pay-later | pay-now`. "Pay now" means the customer scans a static Fonepay QR image bundled into the frontend (`src/assets/fonepay-qr.jpeg`), uploads a screenshot, and an admin flips `paymentStatus` by hand. There is no webhook, no amount verification and no reconciliation. A generic product needs:
- A `PaymentProvider` interface on the server (create intent, verify webhook, refund), with the order total computed server-side (already true) and locked at intent creation.
- At least Stripe (global) plus one regional provider as a plug-in example. Razorpay and Stripe are already in the frontend `package.json` but are never imported, and they belong in the backend anyway.
- Idempotent webhook handling, a `payments` collection, refund flow, and an admin reconciliation view.
- Keep manual / bank-transfer / cash-on-delivery as a provider, not as the only path.

### 2. Cloud file storage (3–4 days)
> **Done (2026-11-28, branch `feat/cloud-storage`):**
> - **One storage module:** `backend/src/services/storage.service.js`, with `local` and `s3` drivers, chosen by `STORAGE_DRIVER`.
> - **Uploads:** media, flash-deal images and payment screenshots all go through it. Files are checked in memory before anything is stored.
> - **Payment proofs:** they stay private and are served only through signed links.
> - **Migration:** `scripts/migrate-uploads-to-cloud.js` copies existing files and rewrites `/uploads/...` references.
> - **Tests:** `npm test` runs with either driver (`TEST_STORAGE=s3` uses an in-memory fake S3).
> - **Not yet verified:** a real provider account.
>
> The original assessment follows.

Uploads go to `backend/public/uploads` (media, flash deals) and to a hard-coded `/var/www/surgicalmartnepal/public/uploads/payments` (payment screenshots), and are served by `express.static`. This breaks on Vercel (read-only, ephemeral disk), on any second server, and on Windows. Needed: one `storage` module with `local` and `s3`-compatible drivers (S3, R2, Spaces, MinIO), one multer config, and signed URLs for payment proofs, which are personal data and are currently public to anyone who can guess a filename.

### 3. SMS (2–3 days)
None exists. Add a `notify` service with email and SMS channels behind an interface, one global driver (Twilio) and one regional example, and templates for order placed / shipped / OTP. Phone validation is Nepal-only today (`/^(\+977-?)?[0-9]{10}$/`) and must become E.164 first (see THEMEABILITY.md §5).

### 4. Tests (12–15 days for a useful baseline)
There are no test files in either app and `backend npm test` is the npm placeholder (exits 1). A baseline that a buyer would accept:
- Backend: Jest/Vitest + supertest + mongodb-memory-server. Auth (user/vendor/admin, token swap, blocked user), ownership checks on every write route, the checkout price path, upload filters. The route matrix in AUDIT.md §6 is a ready-made checklist.
- Frontend: Vitest + Testing Library for cart/checkout/auth contexts; Playwright smoke for the 72 routes (the sweep used for this audit is a starting point).
- CI (GitHub Actions) running lint, tests and build. Lint config also needs splitting: 485 of the 631 lint errors come from linting CommonJS backend code with browser globals.

### 5. Multi-currency (4–6 days)
There is no currency field on Product, Order or Settings. "Rs." is concatenated into strings in 36 files (124 occurrences), "NPR" appears in 3 files, and email templates format money by hand. Needed: a store-level `currency` setting (ISO 4217) plus `Intl.NumberFormat` via one `formatMoney()` helper on both sides. Store money as integer minor units. Today prices are floats and percentage discounts produce fractions, e.g. `regularPrice * (1 - discountValue/100)`. Real multi-currency (display conversion, per-currency price lists) is a further 5+ days and can come later.

### 6. Tax / VAT (4–6 days)
Nothing calculates tax. Vendors must have a 9-digit Nepal VAT number. Orders capture an optional `panNumber` (Nepal PAN) in shipping details. A generic product needs tax classes on products, tax rates by country/region, inclusive vs exclusive display, and tax lines on orders and invoices.

### 7. Shipping rules (4–5 days)
Shipping is a constant `100` in `backend/src/controllers/order.controller.js:19` and again in `src/pages/CheckoutPage.jsx:218`. `weight` and `dimensions` exist on Product but are unused. Needed: shipping zones, flat/weight/price-band methods, free-shipping threshold, per-vendor shipping (the `subOrders` schema exists but is unused).

### 8. Setup wizard (5–7 days)
What a new client hits today on a fresh install:
- Every login returns 400 until `JWT_EXPIRE` is set. It is used in two models but documented nowhere.
- `GET /api/admin/settings/homepage` returns 500 because the default document it creates contains a hero slide with an empty required image.
- Public `/api/settings/homepage`, `/contact` and `/social` return 404 until an admin saves each page.
- The first admin must be created with a CLI script that prompts on stdin.

A wizard should: create the first admin, set store name/logo/colours/currency/country/timezone, email provider keys, payment provider, and write default settings that pass validation.

### 9. Seed / demo data (2–3 days)
None. A buyer evaluating a theme expects `npm run seed` to produce categories, brands, 30–50 products with images the buyer is licensed to use, a vendor, orders in each status, and reviews. The current hero images are hot-linked from `images.dentalkart.com`, a third party.

### 10. Buyer documentation (4–5 days)
Existing docs describe other deployments and older APIs. `docs/vps_hosting.md` is a guide for "dentalkartnepal" with sample DB passwords; `apache-config.txt` points at `/var/www/medical-bazzar` and port 3001. `API-v2-Documentation.md` and `backend/src/API_DOCUMENTATION.md` reference medicalbazaar. `MOBILE_APP_DESIGN_GUIDE.md` is empty. Needed: install guide, env reference, deploy guides (one VPS + one PaaS), rebrand guide, admin user guide, vendor user guide, API reference generated from code, changelog.

### 11. Licence terms (1–2 days + legal review)
No LICENSE file. Frontend `package.json` has no licence field; backend says `ISC`. Before selling: choose terms (e.g. per-site commercial licence), check every dependency licence, remove or license all bundled imagery (`public/uploads` ships 13 uploaded product images and a PDF; `backend/public/uploads/payments` ships 3 customer payment screenshots, which also must be deleted for privacy), and remove third-party hot-links.

### 12. SEO (6–10 days)
The storefront is a client-rendered SPA. Crawlers get one static `<title>Surgical Mart Nepal</title>` and the page description is set later by a `SEOHead` component. There is no sitemap.xml, no robots.txt, no canonical URLs, and no structured data (Product, Offer, BreadcrumbList). Product slugs currently change on every save (AUDIT.md §8 #6), which would destroy indexing on its own. Options: prerender product/category pages at build time (cheaper) or move the storefront to SSR (more work, much better).

### 13. Accessibility (5–8 days)
Not measured by the authors. From the code: many icon-only buttons with no accessible name, colour palette names that do not match values (so contrast was never systematically checked), and inline SVG path data that is malformed. Every admin page logs `<path> attribute d: Expected arc flag`. Add `eslint-plugin-jsx-a11y`, an axe pass in Playwright, fix focus management in dialogs, and run a WCAG 2.2 AA contrast check on the palette.

### 14. Backups (2–3 days)
Nothing in code or docs. Needed: scheduled `mongodump` (or managed-DB snapshots) with retention, the same for uploaded files (or rely on object storage versioning), a documented and tested restore, and an export of orders/customers for the store owner.

### 15. Themeability (8–12 days)
See THEMEABILITY.md: brand name in 33 files, logos in 9, Nepal phone formats in 11, currency in 42. The proposal there gets this to one `store.config` file plus admin settings.
