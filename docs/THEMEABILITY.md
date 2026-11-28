# THEMEABILITY: what it takes to rebrand this for a new client

Audit date: 2026-11-26. Counts are from `grep` over `src/`, `backend/src/`, `index.html` and `tailwind.config.js` as they stood at 13:25 that day. Another session edited `src/App.jsx`, the layout files and `vite.config.js` between 13:18 and 13:25 (see AUDIT.md §0). The counts below include those edits; they move by a few percent, not by category.

> **Status, 2026-11-28 (branch `feat/phase5-store-config`):** steps 1–4 of §4 are done, plus the hard-coded contact defaults from step 7.
> - **Name, logos, palette, fonts, currency, contact defaults, order prefix and shipping** come from `store.config.json`, through `src/config/brand.js` and `backend/src/config/brand.js`.
> - **Analytics IDs** are build settings (`VITE_GA_ID` and so on) and are left out when empty.
> - **Verification:** a test build with a different name, one hex colour and USD produced the new title, palette, name and symbol, with no "Surgical Mart" left in the bundle. The current config builds byte-identical CSS.
> - **Emails and invoices (step 5):** they now use the brand accent colour and logo (`email.accentColor`, `email.logo`) instead of the previous business's orange `#f97316` and its "MB" logo, `logo-orange.png`. The other inline colours are neutral greys and status colours and are left as they are.
> - **Phone, region and tax formats (step 6):** these come from `phone`, `address` and `tax` in the config. Today's Nepal values are the defaults, so validation behaves as before.
> - **Left:** marketing copy, the Fonepay QR image and the hero images (§2.10–2.11). Step 8 (generic Tailwind colours) is optional.
> - The inventory below describes the code as audited, before these changes.

## 1. Short answer

A rebrand today means editing **about 130 files by hand**. Brand identity is spread across five independent mechanisms that do not talk to each other:

1. **Tailwind palette** (`tailwind.config.js`): `primary`, `secondary`, `accent` and an `admin.*` palette whose names no longer match their values.
2. **Hard-coded hex values** in HTML email templates and invoices (359 occurrences in 10 files), which Tailwind cannot reach.
3. **String literals** for name, phone, email, address, currency and copy, spread through ~60 components.
4. **Admin Settings documents** (`settings` collection: contact, social, SEO, homepage) that *some* components read. Many of them fall back to hard-coded Nepal defaults (`src/hooks/useContactSettings.js`).
5. **`index.html`**: static title, favicon, Google Analytics ID, Meta Pixel ID and Google site-verification token.

## 2. Inventory: every file that holds a brand-specific value

"occ" = occurrences in that file.

### 2.1 Colour (2 mechanisms)
- **Theme palette:** `tailwind.config.js` (117 hex values: `primary`, `secondary`, `accent`, `admin.prussian/indigo/ucla/cerulean/sky/cream/slate`, plus scrollbar-plugin fallbacks `#00111e`, `#2a6f97`, `#3a93c7` from an older palette).
- **Palette classes used in components:** 127 files, 6,178 class uses of `primary-*`, `secondary-*`, `accent-*` or `admin-*` (`admin-slate` alone is 4,429). These follow the config automatically and need no edits *if* the config is fixed.
- **Generic Tailwind colours** that bypass the theme: 3,089 uses (`blue-*` 178, `gray-*`, `green-*`, `red-*`…). These do **not** follow a rebrand.
- **Hard-coded hex** (do not follow a rebrand), 10 files: `backend/src/services/email.service.js` (109), `backend/src/controllers/vendor.controller.js` (20, inline vendor-welcome email), `src/components/ui/UserEmailInvoice.jsx` (40), `src/components/ui/VendorEmailInvoice.jsx` (28), `src/components/ui/InvoicePrintPage.jsx` (27), `src/pages/admin/AdminDashboard.jsx` (10, chart colours), `src/components/AboutSection.css` (5), `src/pages/admin/InvoicePrintPage.jsx` (2), `src/index.css` (1). 33 distinct hex values across `src/`. Email templates use orange `#f97316`, which is not in the palette at all.

### 2.2 Font (1 file + 34 class uses)
- `tailwind.config.js:153-154` declares `sans: Inter` and `heading: Poppins`. **Neither font is loaded anywhere**: no `<link>`, no `@font-face`, no `@fontsource` package. The only `@font-face` in the original built CSS is Swiper's icon font. Every visitor sees the OS fallback sans-serif.
- `font-heading` is used 34 times in `src/`.

### 2.3 Logo / favicon (9 files, 4 different images)
- `src/assets/SMlogo.jpeg` (1.4 MB JPEG, shipped to every visitor in the original build), now `src/assets/SMlogo-336.jpg` (another session swapped it in at 13:23): `src/components/layout/Header.jsx:18`.
- `/uploads/logo-main.png` (served from `public/uploads`): `src/components/AboutSection.jsx`, `src/components/layout/AdminLayout.jsx:292`, `src/components/layout/Footer.jsx:91`, `src/pages/SignupPage.jsx:237`.
- `logo-orange.png`: `backend/src/services/email.service.js:618`, `src/components/ui/InvoicePrintPage.jsx:233`, `src/components/ui/VendorEmailInvoice.jsx:233`.
- `src/assets/favicon.png`: `index.html:5`.

### 2.4 Business name (33 files, 83 occurrences)
"Surgical Mart Nepal", "SM Nepal", "Medical Devices Nepal", "medicalbazzar", "mbnepal":
`index.html`, `src/components/AboutSection.jsx`, `src/components/error/PaymentErrorBoundary.jsx`, `src/components/layout/{AdminLayout,Footer,Header,VendorLayout}.jsx`, `src/components/seo/SEOHead.jsx`, `src/components/ui/{InvoicePrintPage,UserEmailInvoice,VendorEmailInvoice}.jsx`, `src/components/ui/admin-design-system.txt`, `src/contexts/{AdminSearchContext,CacheContext}.jsx`, `src/hooks/useContactSettings.js`, `src/pages/{AboutPage,AllCategoriesPage,BrandsPage,CategoryDetailPage,HomePage,LoginPage,ProductDetailPage,SignupPage}.jsx`, `src/pages/admin/AdminOrderDetailPage.jsx`, `src/pages/admin/settings/ContactSettingsPage.jsx`, `src/pages/vendor/LoginPage.jsx`, `backend/src/controllers/{product,settings,vendor}.controller.js`, `backend/src/models/product.model.js`, `backend/src/routes/{order,product}.routes.js`, `backend/src/services/email.service.js` (default `EMAIL_FROM_NAME`, every subject line, and the fallback site URL `https://medicalbazarnepal.com`).
Also `package.json` `"name": "mbnepal"`, backend description "SM Nepal Backend API", and the order-number prefix `MB` (`backend/src/models/order.model.js`, `backend/src/controllers/order.controller.js:162`).

### 2.5 Phone numbers and phone format (11 files, 53 occurrences)
- **Real numbers in code:** WhatsApp `9779851169537` in `src/components/flashDeals/FlashDealCard.jsx:26`; default `+977 980-123-4567` in `src/hooks/useContactSettings.js:7` and `src/pages/admin/settings/ContactSettingsPage.jsx:115`.
- **Nepal-only validation** `/^(\+977-?)?[0-9]{10}$/`: `backend/src/models/user.model.js`, `backend/src/models/vendor.model.js` (×2), `backend/src/controllers/vendor.controller.js` (×2), plus client-side copies in `src/components/checkout/ShippingDetailsStep.jsx`, `src/pages/SignupPage.jsx`, `src/pages/account/ProfilePage.jsx`, `src/pages/admin/CreateVendorPage.jsx`.

### 2.6 Email addresses (5 files)
`support@medicalbazzar.com` (`src/pages/vendor/LoginPage.jsx` ×4), `info@medicalbazzar.com.np` (`src/hooks/useContactSettings.js:6`, `src/pages/admin/settings/ContactSettingsPage.jsx:101`), `support@mbnepal.com` (`src/components/error/PaymentErrorBoundary.jsx:72`), `admin@mbnepal.com` (`src/components/layout/AdminLayout.jsx:348`).

### 2.7 Address (7 files, 76 matches including province lists)
`src/hooks/useContactSettings.js` ("Kathmandu Medical College Road, Kathmandu"), `src/pages/admin/settings/ContactSettingsPage.jsx`, `src/pages/AboutPage.jsx`, `src/components/checkout/ShippingDetailsStep.jsx` (the seven Nepal provinces as the only options), `src/pages/account/ProfilePage.jsx`, `src/pages/admin/VendorEditPage.jsx:102` (Kathmandu/Lalitpur/Bhaktapur city list), `backend/src/controllers/test.controller.js`.

### 2.8 Social links and tracking IDs (5 + 2 files)
- `src/components/flashDeals/FlashDealCard.jsx` (wa.me), `src/pages/admin/settings/SocialSettingsPage.jsx` (placeholders only, the real values come from settings). Footer and header read social settings.
- `index.html`: GA `G-N8RT0KGZ62` (lines 11, 17), Meta Pixel `774780844933696` (lines 30, 38), `google-site-verification` token (line 7). Pixel ID is repeated in `src/config/metaPixel.js:15` and `:53`. Because these are hard-coded, **every dev, staging and demo build reports page views to the original client's analytics.** This audit's own local test loads did.

### 2.9 Currency (42 files, 136 occurrences)
"Rs." is string-concatenated in 36 files (124 occurrences), "NPR" in 3, `en-IN` locale formatting in a few. Biggest: `backend/src/services/email.service.js` (13), `src/pages/CartPage.jsx` (7), `src/utils/metaPixelExamples.js` (7), `src/pages/admin/{AdminOrderDetailPage,ProductsPage}.jsx` (6 each), `src/components/checkout/CartReviewStep.jsx`, `src/components/ui/{CategoryBrandSelectorModal,ProductSelectorModal,InvoicePrintPage}.jsx` (5 each). Full list: run `grep -rlE '\bRs\b\.?|\bNPR\b' src backend/src`.
Shipping of "Rs. 100" is a numeric constant in `backend/src/controllers/order.controller.js:19` and `src/pages/CheckoutPage.jsx:218`.

### 2.10 Payment branding
`src/assets/fonepay-qr.jpeg`, a real merchant QR code bundled into the app and shown on the "pay now" step (`src/components/checkout/PaymentStep*.jsx`).

### 2.11 Hot-linked third-party images
`src/components/layout/Hero.jsx:9-17`: three hero images from `images.dentalkart.com`.

## 3. Edit count

| What | Files | Edits (approx.) | Follows a config change today? |
|---|---|---|---|
| Palette values | 1 | ~117 hex values | yes, but names are wrong |
| Palette-class components | 127 | 0 if palette fixed | yes |
| Generic Tailwind colours | ~150 | up to 3,089 | **no** |
| Hard-coded hex (emails, invoices, charts) | 10 | 359 | **no** |
| Fonts | 1 (+ loader) | 3 | n/a, fonts not loaded |
| Logos / favicon | 9 | 9 + 4 images | **no** |
| Business name | 33 + 2 manifests | 83+ | **no** |
| Phones (values + validation) | 11 | 53 | **no** |
| Emails | 5 | 8 | **no** |
| Address / provinces / cities | 7 | ~25 meaningful | **no** |
| Social / tracking IDs | 3 | 7 | **no** |
| Currency | 42 | 136 | **no** |
| Payment QR | 1 image | 1 | **no** |
| Hero images | 1 | 3 | **no** |
| **Minimum to rebrand without changing the palette's generic colours** | **≈ 130 files** | **≈ 800 edits** | |

## 4. Smallest change that gets to "edit one config file"

The aim is a single `store.config.json` at the repo root, with no new framework, no theme engine, and nothing a buyer must learn beyond JSON. Read it once at build time (frontend) and at boot (backend).

```jsonc
// store.config.json
{
  "name": "Surgical Mart Nepal",
  "shortName": "SM Nepal",
  "legalName": "…",
  "url": "https://example.com",
  "logo": { "header": "/brand/logo.svg", "footer": "/brand/logo-light.svg", "email": "/brand/logo-email.png", "favicon": "/brand/favicon.png" },
  "colors": { "primary": "#033f63", "secondary": "#28666e", "accent": "#7c9885", "neutral": "#475569" },
  "fonts": { "body": "Inter", "heading": "Poppins", "googleFontsUrl": "https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Poppins:wght@600;700&display=swap" },
  "locale": { "country": "NP", "language": "en", "currency": "NPR", "currencyDisplay": "Rs.", "timezone": "Asia/Kathmandu" },
  "contact": { "email": "…", "phone": "+977…", "whatsapp": "977…", "address": "…" },
  "social": { "facebook": "", "instagram": "", "youtube": "" },
  "analytics": { "gaId": "", "metaPixelId": "", "googleSiteVerification": "" },
  "orders": { "numberPrefix": "MB", "flatShipping": 100 },
  "address": { "regions": ["Koshi", "Madhesh", "Bagmati", "Gandaki", "Lumbini", "Karnali", "Sudurpashchim"], "phoneRegex": "^(\\+977-?)?[0-9]{10}$", "taxIdLabel": "PAN", "taxIdRegex": "^[0-9]{9}$" },
  "features": { "vendors": true, "flashDeals": true, "chat": true, "payNowQr": "/brand/payment-qr.png" }
}
```

Steps, in order of payoff (≈ 8–12 days total):

1. **Palette → CSS variables (1 day).** In `tailwind.config.js` define `primary`, `secondary`, `accent`, `neutral` as `rgb(var(--color-primary-500) / <alpha-value>)` etc. A small plugin generates the 50–900 shades from `store.config.colors`. Rename `admin.*` to semantic names (`admin.surface`, `admin.accent`…) with a codemod. 6,178 class uses keep working, and the palette lives in one place.
2. **One `brand` module per side (1 day).** `src/config/brand.js` imports `store.config.json` (Vite handles JSON). `backend/src/config/brand.js` `require`s it. Replace the 83 name literals, 8 emails, 3 phones and logo imports with `brand.*`. Mechanical, about 50 files.
3. **`formatMoney()` (1 day).** One helper on each side using `Intl.NumberFormat(locale.language + '-' + locale.country, { style: 'currency', currency })`, replacing the 136 "Rs."/"NPR" sites.
4. **Inject `index.html` values at build (0.5 day).** A 20-line Vite plugin (`transformIndexHtml`) writes title, favicon, fonts `<link>`, GA and Pixel snippets from config, and **omits analytics entirely when the IDs are empty**. That stops dev builds polluting the client's analytics.
5. **Emails and invoices (2–3 days).** Move the 359 inline hex values and the copy in `email.service.js`, `vendor.controller.js` and the three invoice components into a small template set that reads `brand.colors` and `brand.logo.email`. Use MJML or a plain template literal per email.
6. **Locale-driven validation (1–2 days).** Replace the Nepal phone regex (6 places) and the province/city lists with `config.address.*`, or better, store E.164 and use `libphonenumber-js` with `locale.country`. Make `clinicName`, `panNumber` and vendor `vatNumber` generic (`companyName`, `taxId`, labels from config).
7. **Admin Settings stay as the runtime layer (0.5 day).** `store.config.json` provides defaults. The existing settings collection overrides contact, social and SEO at runtime. Remove the hard-coded fallbacks in `useContactSettings.js`.
8. **Generic Tailwind colours (optional, 2–3 days).** Codemod `blue-*` (178 uses) to `primary-*` and decide case by case for status colours (`green`/`red`/`yellow` can stay semantic). Not required for a first sale.

After steps 1–4 (≈ 3.5 days) a rebrand is one JSON file plus dropping four images into `public/brand/`. Steps 5–7 make emails, invoices and forms follow.

## 5. Medical- and Nepal-specific assumptions baked into the code (Part D #28)

These must become configuration, or be removed, before the product is general-purpose.

### Fields
| Where | Assumption |
|---|---|
| `backend/src/models/order.model.js` `shippingDetails.clinicName` | Buyer is a clinic. Used in 9 files (checkout, invoices, emails, admin order view) |
| `order.model.js` `shippingDetails.panNumber` | Nepal PAN (tax ID); 3 files |
| `order.model.js` `shippingDetails.province` (required) | Nepal's seven provinces; there is no postcode or country field on orders |
| `backend/src/models/vendor.model.js` `vatNumber` (required, unique, `/^[0-9]{9}$/`) | Nepal 9-digit VAT. A vendor without one cannot be created |
| `vendor.model.js` `companyRegistrationCertificate` (required) | Regulated-goods supplier |
| `user.model.js` / `vendor.model.js` phone validators `/^(\+977-?)?[0-9]{10}$/` | Nepal mobile numbers only; message says "valid Nepali phone number" |
| `user.model.js` email regex `(\.\w{2,3})+$` | Rejects any TLD longer than 3 letters (`.info`, `.store`, `.agency`, `.health`). Confirmed live |
| `product.model.js` `expiryDate`, `packageDocument`, `packagingDescription` | Medical/consumable goods |
| `flashDeal.model.js` `expiryDate`, categories `'New Product' \| 'Limited Stock' \| 'Seasonal Sale'` | Fixed enum |
| `order.model.js` `paymentMethod: 'pay-later' \| 'pay-now'` | Manual payment only |
| `order.model.js` / `order.controller.js:162` order number `MB<date><6 digits>` | Prefix from "Medical Bazaar" |
| `user.model.js` `state`, `zipCode`; orders have neither | Profile and order addresses disagree |

### Copy
- Default homepage settings in `backend/src/controllers/settings.controller.js:19-27`: "Featured Medical Devices", "New Medical Supplies", "Subscribe for Health Updates".
- Email templates in `email.service.js`: "Your Trusted Medical Equipment Partner", "medical supplies platform".
- Test fixtures and placeholders: "Dr. John Doe", "City Medical Center", "Dental Handpiece", "Surgical Mask" (`backend/src/controllers/test.controller.js`).
- 277 occurrences of medical/surgical/dental/clinic/healthcare/hospital/doctor wording across 49 files (titles, SEO defaults, About page, hero, empty states).
- Page titles: "Medical Devices Nepal | Quality Healthcare Equipment" (`SEOHead`).

### Categories and catalogue
- No categories are hard-coded in the database layer, but `public/uploads` ships dental product images (Endomotor, Gingifast, Restorative, Prosthodontics) and the hero hot-links dental equipment from `images.dentalkart.com`.

### Currency, phone and address formats
- Currency "Rs." in 42 files, `en-IN` number formatting, flat shipping Rs 100.
- Phone `+977` in 11 files; WhatsApp deep link with a fixed Nepal number.
- Provinces (Koshi … Sudurpashchim) as the only shipping region options; city pick-lists Kathmandu/Lalitpur/Bhaktapur in vendor edit.
- Fonepay QR as the only "pay now" path.
- Timezone: dates are built with `new Date()` and server-local `setHours(23,59,59)` for report ranges. There is no store timezone.
