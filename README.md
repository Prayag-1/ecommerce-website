# Surgical Mart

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

On a new store, open `/setup` in the browser to create the first admin. It asks for the setup code that the backend prints in its log when it starts, or the `SETUP_TOKEN` value in `backend/.env`. The page closes once an admin exists. `node backend/scripts/createAdmin.js` still works from the command line.

## Rebranding

Store identity lives in one file, [store.config.json](store.config.json):

- name, short name and logo text
- SEO site name and default title
- logo and favicon file names (the files go in `src/assets/brand/`)
- colour palettes (one hex colour each, or a full shade map)
- fonts
- currency symbol and code, number format
- default contact details
- order-number prefix and flat shipping fee
- email and invoice accent colour and logo
- phone format (country code and number of digits)
- province/state list and vendor city list
- tax-ID labels and the vendor tax-ID format

Edit it, replace the images in `src/assets/brand/`, and rebuild both apps. The build also publishes those images at `/brand/<file>`, which is where emails load the logo from. Contact, social and SEO values saved in Admin > Settings still override the defaults at runtime. Analytics IDs are build settings in `.env.production` (see `.env.example`).

Still store-specific: the About page and other marketing copy (only the store name is filled in), the Fonepay QR image on the pay-now step, and the homepage hero images. See [docs/THEMEABILITY.md](docs/THEMEABILITY.md).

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
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/surgicalmart_test npm test
```

They start the API, seed sample users, vendors and products, and re-run the security, checkout and file-storage checks (`backend/tests/security`). Add `TEST_STORAGE=s3` to run them against an in-memory fake S3 server instead of the local disk. Outgoing email is blocked during the run. CI (`.github/workflows/ci.yml`) runs them on every push, together with the frontend build, lint and `npm audit`.

## Docs

- [docs/AUDIT.md](docs/AUDIT.md): code audit and defect list
- [docs/GAPS.md](docs/GAPS.md): what is missing for a general-purpose product
- [docs/THEMEABILITY.md](docs/THEMEABILITY.md): what a rebrand touches today
