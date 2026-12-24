# Nooko

Multi-vendor e-commerce store: React + Vite storefront and admin/vendor panels (this folder), Express + MongoDB API (`backend/`).

## Setup

Requirements: Node.js 22, MongoDB 7 or newer.

```bash
# API
cd backend
cp .env.example .env        # fill in MONGODB_URI, JWT_SECRET, CORS_ORIGINS, BREVO_API_KEY
npm install
npm run dev                 # http://localhost:5000

# Storefront (in another terminal, from the project root)
cp .env.example .env.production   # VITE_API_URL and optional analytics IDs
npm install
npm run dev                 # http://localhost:5173, proxies /api to port 5000
```

You don't need the first terminal: `npm run dev` in the project root starts the API too if nothing is answering on port 5000, and Ctrl+C stops both. API requests wait while the API starts or restarts after a backend edit, so they don't fail in the meantime. Set `API_AUTOSTART=0` to run the API yourself. On your own machine `backend/.env` is optional: without it the API uses MongoDB at `mongodb://127.0.0.1:27017/nooko` and a development-only login secret, and says so when it starts. In production (`NODE_ENV=production`) it refuses to start until `MONGODB_URI` and `JWT_SECRET` are set.

If MongoDB isn't reachable, the API keeps running, answers `503 The store is temporarily unavailable`, and reconnects by itself; `GET /api/health` shows whether the database is connected. If the API crashes, the Vite dev server prints one line saying so instead of a stack trace per request; saving the fix restarts it.

On a new store, open `/setup` in the browser to create the first admin. It asks for the setup code that the backend prints in its log when it starts, or the `SETUP_TOKEN` value in `backend/.env`. The page closes once an admin exists. `node backend/scripts/createAdmin.js` still works from the command line.

## Rebranding

Store identity lives in one file, [store.config.json](store.config.json):

- name, short name and logo text
- SEO site name and default title
- logo and favicon file names (the files go in `src/assets/brand/`); the logo is a small square mark shown next to the store name
- homepage headline (`hero`) and the About page text (`about`)
- colour palettes (one hex colour each, or a full shade map): `primary` is the accent used for buttons, `secondary` and `accent` are supporting colours; greys are fixed warm neutrals
- fonts
- currency symbol and code, number format
- default contact details
- order-number prefix and flat shipping fee
- email and invoice accent colour and logo
- phone format (country code and number of digits)
- province/state list and vendor city list
- tax-ID labels and the vendor tax-ID format

Edit it, replace the images in `src/assets/brand/`, and rebuild both apps. The build also publishes those images at `/brand/<file>`, which is where emails load the logo from. Contact, social and SEO values saved in Admin > Settings still override the defaults at runtime. Analytics IDs are build settings in `.env.production` (see `.env.example`).

Handing the app to a new store whose database was used before? Run `npm run reset-store-settings` in `backend/` once (with `MONGODB_URI` set). It clears contact details, SEO text and homepage titles saved by the previous setup so the values in `store.config.json` show again. Products, orders and customers are not touched.

The default brand is **Nooko Store**. Online QR payment is off until you add the store's own QR image (see Payments below).

### Design system

- **Colour tokens** (Tailwind names): `primary-500` #2457C5 (buttons, links, active states), `primary-600` #1D46A3 (hover), `primary-50` #EAF2FF (ice-blue surfaces), `gray-900` #152A45 (Deep Navy headings), `gray-600` #526176 (body text), `gray-500` #64748B (secondary text), `gray-200` #DCE4EF (borders), `gray-50` #F7F9FC (page background), `secondary-600` #0F766E (teal: success, trust, delivery), `accent-600` #B45309 (amber: discounts). Brand palettes live in `store.config.json`; neutrals in `tailwind.config.js`.
- **Type:** Manrope for headings, Inter for text (15px body). Page titles 28/36px, section titles 20/24px, hero 34–56px.
- **Shape:** buttons and inputs 8px radius, cards 12px, large panels 16px; 1px borders do the separating, shadows only on hover and overlays. No gradients, glass or decorative shapes.
- **Layout:** top navigation in the shop (two rows on desktop with a categories mega menu; a drawer on phones), sidebars only in admin and seller areas, the main action always visible (sticky buy bar on phones).
- **Shared pieces:** `src/index.css` (`.card`, `.btn-primary`, `.btn-outline`, `.input`, `.badge-deal`, `.section-title`, `.page-wrap`) and `src/components/ui/` (`SectionHeader`, `PageHeader`, `ProductCard`, `TileRow`, `EmptyState`, `NotFoundState`) plus `src/components/home/` for homepage sections.
- **Content:** the homepage only shows what the catalogue has. With no products yet it shows how ordering works and a "being stocked" message instead of placeholder products. The admin is light by default (set `localStorage.adminTheme = 'dark'` for the dark theme).

## Payments

Customers can pay later (cash on delivery) or, if the store accepts it, "pay now". Pay now means scanning the store's QR code, paying in their banking app, then uploading a screenshot and entering the transaction ID. An admin confirms each payment by hand.

- **Turning it on or off:** set `payments.payNow.enabled` in `store.config.json` and put the merchant QR image in `src/assets/brand/` (file name in `payments.payNow.qrImage`). With it off, the option is hidden and the API refuses pay-now orders.
- **Checks at checkout:**
  - A screenshot and a transaction ID are both required.
  - The same screenshot or transaction ID can't be used for a second order, unless the first was cancelled.
  - Hidden photo data (location, device) is removed from the screenshot.
  - A checkout that is retried after a network error never creates two orders.
- **Checks when an admin verifies:**
  - The order page shows the expected amount and the transaction ID. Find that ID in the merchant account before marking the order paid, because a screenshot can be edited.
  - Rejecting, refunding or undoing a confirmed payment needs a note.
  - Every change records who made it and when.

## Stories and videos

Admin > Stories & Videos manages two kinds of content:
- **Stories:** circles under the homepage banner. Tapping one opens a full-screen viewer that moves on by itself.
- **Videos:** a swipeable feed at `/videos`. The video in view plays, muted until tapped.

Upload the image or video in the media library first: JPG/PNG/WebP, or MP4/MOV/WebM up to 50 MB. Each item can link to a product, be hidden, be put in order, or hide itself after a date.

## Search engines

The backend serves `/robots.txt` and `/sitemap.xml` (also at `/api/seo/robots.txt` and `/api/seo/sitemap.xml`):
- **sitemap.xml** lists the home page, the listing pages, and every active category, brand and approved product. Addresses use `url` from `store.config.json`.
- **robots.txt** keeps admin, vendor, account, cart and checkout pages out of search results.
- **Admin control:** both follow Admin > Settings > SEO, which has a custom robots.txt box and a sitemap on/off switch.

In production, forward `/robots.txt` and `/sitemap.xml` to the backend the same way `/api` is forwarded. For Apache:

```apache
ProxyPass /robots.txt http://localhost:5000/robots.txt
ProxyPass /sitemap.xml http://localhost:5000/sitemap.xml
```

Then submit `https://<your-site>/sitemap.xml` in Google Search Console.

Each page also gets its own title and description and a canonical address without query strings. Product pages include structured data (price, currency, stock, brand) for rich results. The storefront is still rendered in the browser: Google reads it, but some other search engines and link previews only see the page's static HTML.

## File storage

Uploads (media library, flash-deal images, payment screenshots) are stored on the server's disk by default. To use cloud storage (AWS S3, Cloudflare R2, DigitalOcean Spaces or MinIO), set `STORAGE_DRIVER=s3` and the `S3_*` settings in `backend/.env` (see `backend/.env.example`). Make only the bucket's `public/` prefix publicly readable.

To move existing files:

```bash
cd backend
node scripts/migrate-uploads-to-cloud.js           # dry run: shows what would change
node scripts/migrate-uploads-to-cloud.js --apply   # uploads files and updates the database
```

Back up the database first.

## Tests

The backend checks run against a throwaway database. The database name must contain `test`, because the tests wipe it:

```bash
cd backend
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/nooko_test npm test
```

They start the API, seed sample users, vendors and products, and re-run the security, checkout and file-storage checks (`backend/tests/security`). Add `TEST_STORAGE=s3` to run them against an in-memory fake S3 server instead of the local disk. Outgoing email is blocked during the run. CI (`.github/workflows/ci.yml`) runs them on every push, together with the frontend build, lint and `npm audit`.

## Docs

- [docs/AUDIT.md](docs/AUDIT.md): code audit and defect list
- [docs/GAPS.md](docs/GAPS.md): what is missing for a general-purpose product
- [docs/THEMEABILITY.md](docs/THEMEABILITY.md): what a rebrand touches today
