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

Create the first admin with `node backend/scripts/createAdmin.js`.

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

Edit it, replace the images in `src/assets/brand/`, and rebuild both apps. Contact, social and SEO values saved in Admin > Settings still override the defaults at runtime. Analytics IDs are build settings in `.env.production` (see `.env.example`).

Not yet driven by the config: email and invoice colours, phone and address validation (Nepal formats), province lists, and the about-page copy beyond the store name. See [docs/THEMEABILITY.md](docs/THEMEABILITY.md).

## Tests

The backend checks run against a throwaway database. The database name must contain `test`, because the tests wipe it:

```bash
cd backend
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/surgicalmart_test npm test
```

They start the API, seed sample users, vendors and products, and re-run the security and checkout checks from the audit (`backend/tests/security`). Outgoing email is blocked during the run. CI (`.github/workflows/ci.yml`) runs them on every push, together with the frontend build, lint and `npm audit`.

## Docs

- [docs/AUDIT.md](docs/AUDIT.md): code audit and defect list
- [docs/GAPS.md](docs/GAPS.md): what is missing for a general-purpose product
- [docs/THEMEABILITY.md](docs/THEMEABILITY.md): what a rebrand touches today
