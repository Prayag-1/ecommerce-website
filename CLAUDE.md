# CLAUDE.md

Guidance for AI agents working in this repository.

## What this is

**Nooko Store** — a multivendor e-commerce platform for medical and surgical
supplies, built as a white-label store template. All products appear to
customers under the Nooko Store brand; vendors stay anonymous.

The codebase was rebranded to Nooko throughout on 23 Dec 2026. The earlier
MBNEPAL and SM Nepal names are gone from every file, the package is
`nooko-store`, and the localStorage cache prefix is `nooko_cache_` (the old
`mbnepal_cache_` keys are swept on mount by `src/contexts/CacheContext.jsx`).

**One leftover:** the repository folder is still named `surgical-mart-main`.
Renaming it is safe but has to be done outside the repo. Do not rename anything
inside the repo to match the folder.

The brand shown to customers comes from `store.config.json`, not from the
package name. To rebrand a deployment, edit that file.

## Stack

| Layer | What |
| --- | --- |
| Frontend | React 19, Vite 6, Tailwind 3, Radix UI, React Router 7 |
| Data fetching | axios via `src/services/`, TanStack Query (orders only so far) |
| State | React Context — 10 providers in `src/contexts/` |
| Backend | Express 4, Mongoose 8 / MongoDB, CommonJS (`"type": "commonjs"`) |
| Auth | JWT, bcryptjs, token in `localStorage`, attached by axios interceptor |
| Storage | local disk or S3-compatible, switched by `STORAGE_DRIVER` |
| Email | Brevo (`BREVO_API_KEY`) |

The frontend is ESM (`"type": "module"`), the backend is CommonJS. Do not mix
`import`/`require` across that boundary.

## Commands

Run frontend commands from the repo root, backend commands from `backend/`.

| Purpose | Command | Where |
| --- | --- | --- |
| Run everything (API :5000 + site :5173) | `npm run dev` (starts the API too, via `scripts/api-dev-server.mjs`; `dev:all` is an alias) | root |
| Frontend only | `API_AUTOSTART=0 npm run dev` | root |
| Build | `npm run build` | root |
| Lint | `npm run lint` | root |
| API (watch) | `npm run dev` | `backend/` |
| API (production) | `npm start` | `backend/` |
| Tests | `TEST_MONGODB_URI=mongodb://127.0.0.1:27017/nooko_test npm test` | `backend/` |

There is no frontend test suite and no typecheck step. `npm test` exists only
in `backend/` and runs the security and correctness checks in `tests/security/`.

## MUST / NEVER

Breaking these breaks the build, the data, or security.

- **NEVER hardcode a brand colour.** Colours come from `store.config.json`,
  which `tailwind.config.js` reads at build time to generate the palette. Use
  `primary-500`, `secondary-500`, `accent-500`. A literal `#f97316` or
  `bg-orange-500` is a bug — see "Stale docs" below.
- **NEVER commit `.env`, `.env.production`, `backend/.env`, or `*.local.txt`.**
  `.gitignore` already covers them and nothing sensitive is currently tracked.
  Keep it that way. Only `.env.example` files are tracked.
- **NEVER point `npm test` at a real database.** The seed **drops** the
  database it is given. The runner refuses any database name not containing
  `test`; do not work around that check.
- **`MONGODB_URI` is the variable the application reads.** `MONGO_URI` and
  `DATABASE_URL` appear only as fallbacks in two standalone scripts. Do not
  introduce them anywhere else.
- **NEVER expose vendor identity to customers.** Vendors are anonymous by
  product requirement. Vendor names belong on vendor invoices and in admin
  views only, never in a customer-facing response or page.
- **NEVER put pricing on a vendor invoice.** Vendors receive order details
  without prices.
- **Uploads are runtime data.** `public/uploads/` and `backend/public/uploads/`
  are gitignored. Never commit a file into them.
- **Use `src/services/api.js` for authenticated calls.** It holds the axios
  instance, the JWT request interceptor and the HTML-response rejection. A bare
  `axios.get` to the API skips auth and error handling.

## Preferences

Worth following, but nothing breaks if you don't.

- Mobile-first. Design for a phone, then scale up; the storefront should feel
  closer to a native app than a responsive site.
- Radix primitives for anything interactive (dialog, select, tabs, toast).
  `RADIX_UI_GUIDE.md` covers the local patterns.
- `react-hot-toast` for notifications.
- `lucide-react` for icons; `@heroicons/react` and `react-icons` are also
  present, which is redundant — prefer lucide in new code.
- New data fetching: prefer a TanStack Query hook in `src/hooks/queries/` over
  a raw service call in a component. Only orders do this today.

## Stale docs — read this before trusting any design file

**`design-system.txt` described an orange, red and yellow palette. The store is
blue.** `store.config.json` sets primary to `#2457C5`. Its colour section has
been replaced with a pointer to that file, so it cannot go stale again on the
next rebrand.

- Trust `store.config.json` and `tailwind.config.js` for colour, always.
- `design-system.txt` is still useful for layout, spacing, typography and
  component patterns — ignore its colour section.
- `new-guidelines.txt`, `prompt.txt` and the empty `MOBILE_APP_DESIGN_GUIDE.md`
  were deleted on 23 Dec 2026. If you see them referenced anywhere, that
  reference is out of date.

## Layout

```
src/
  components/   101 files — admin/, auth/, cart/, checkout/, products/, ui/, ...
  pages/        73 files — account/, admin/, vendor/
  contexts/     10 React context providers
  services/     axios instances and API wrappers
  hooks/        hooks/queries/ holds TanStack Query hooks
  config/       api base URL and client config
backend/src/
  models/       16 Mongoose models
  routes/       21 route modules
  controllers/  middleware/  services/  utils/  config/
backend/tests/security/   verify-*.mjs checks, seed.cjs
docs/                     AUDIT.md, GAPS.md, THEMEABILITY.md, API html docs
```

## Environment

Backend reads: `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRE`, `PORT`, `NODE_ENV`,
`CLIENT_URL`, `CORS_ORIGINS`, `TRUST_PROXY`, `AUTH_RATE_LIMIT`, `SETUP_TOKEN`,
`STORAGE_DRIVER`, `S3_*`, `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`,
`PAYMENT_*`, `STORE_CONFIG`.

Frontend reads: `VITE_API_URL`, `VITE_META_PIXEL_ID`.

`backend/src/config/env.js` validates required variables at startup and falls
back to a local MongoDB in development. See `backend/ENVIRONMENT_SETUP.md`.

## Before you finish a change

1. `npm run lint` from the root.
2. `npm test` from `backend/` if you touched anything server-side, with a
   throwaway database.
3. If you changed branding, check it against `store.config.json` rather than
   any `.txt` design file.
