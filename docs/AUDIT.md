# AUDIT: Surgical Mart Nepal e-commerce codebase

Audit date: 2026-11-26. Read-only audit; nothing in the project was changed except the three new files `docs/AUDIT.md`, `docs/THEMEABILITY.md` and `docs/GAPS.md`. Companion docs: [THEMEABILITY.md](THEMEABILITY.md), [GAPS.md](GAPS.md).

## 0. Ground rules and caveats (read first)

- **Not its own git repo.** `git rev-parse --show-toplevel` prints `C:/Users/nepal`, so the git repository is the user's home folder. This project shows there as one untracked directory (`?? ./`), so it has **no history of its own**. A captured `git log` sits in the stray root file `tatus`; it shows the project was originally a `main` branch with "Initial clean commit for SurgicalMartNepal".
- **The code changed during the audit.** Another Claude session on this machine, `surgical-mart-main-d1`, was editing the project while this audit ran:
  - 13:18 `package.json`: removed `aws-sdk`, `firebase`, `sequelize`, `typeorm`, `uuid`; bumped `swiper` to ^12.2.0.
  - 13:22–13:23 `src/App.jsx` (route-level `lazy()`), five layout files, `src/index.css`, `src/pages/admin/SettingsPage.jsx`, and a new 9.7 KB `src/assets/SMlogo-336.jpg` replacing the 1.4 MB header logo.
  - 13:24 `vite.config.js` (`manualChunks`), `package-lock.json` (13:24:57), and a `dist/` build in the project root.
  - No backend source file changed.

  **What that means for the numbers:** install, `npm audit`, lint and the first build all ran on the original code (finished 13:16–13:19, before the source edits). The browser pass and page-weight measurements ran on the modified frontend, because that is what was on disk by then. Both sets of numbers are reported and labelled. The original frontend sources were recovered from the first build's source map for comparison.
- **Runtime isolation.** The backend ran from a copy in the session scratchpad against a throwaway MongoDB 8.2 on port 27099, with test users created by a seed script. Outbound email (Brevo) was blackholed with `HTTPS_PROXY=127.0.0.1:9`, so no mail left the machine. The frontend build was served by `vite preview` from the scratchpad.
- **One side effect.** `index.html` hard-codes the production Google Analytics and Meta Pixel IDs, so the local test page loads in the browser pass were reported to the client's real GA property and Pixel as `localhost` page views (about 120 loads).
- Test labels such as "T14" refer to the numbered security tests whose output is kept in the audit scratchpad (`sec.out`).

## 1. Stack

| Layer | What | Version installed |
|---|---|---|
| Frontend | React | 19.0.0 |
| | Vite | 6.4.6 |
| | Tailwind CSS | 3.4.17 |
| | Radix UI (24 packages), TanStack Query 5.83, React Router 7.18.7, axios, swiper, recharts, react-hot-toast, lucide/heroicons/react-icons, fuse.js | |
| Backend | Express | 4.22.1 |
| | Mongoose | 8.20.2 (MongoDB) |
| | multer 1.4.5-lts.2, sharp 0.34.1, jsonwebtoken, bcryptjs, @getbrevo/brevo (unused; email goes through raw axios to the Brevo REST API), nodemailer (unused), winston (unused), express-validator (unused), morgan (dev only) | |
| Size | Frontend `src/`: 219 files now (217 originally): 179 `.jsx`, 27 `.js`, rest assets. 79 `<Route>` elements = **72 `path` routes** + 4 index routes + layout wrappers. | |
| | Backend `backend/src/`: 65 files, **15 models**, **19 route files / 19 `app.use('/api…')` mounts**, 18 controllers, 1 service (email), 3 middleware. Plus `backend/scripts/` (4). | |

## 2. Data model: every model and its fields

(`ref` = ObjectId reference; † = required.)

- **User**: name†, email† (unique, lowercase, regex rejects TLDs over 3 letters), password† (bcrypt, `select:false`, min 6), role (`user|vendor|admin`), phone (Nepal regex), address, city, state, zipCode, isEmailVerified, emailVerificationToken/Expire, emailVerificationOTP/Expire (sha256), resetPasswordToken/Expire, totalOrders, totalSpent, status (`active|blocked|unverified`), blockReason, lastPurchase, wishlist[ref Product], createdAt.
- **Vendor** (separate collection from User): name†, email† (unique), password† (min 8, bcrypt), primaryPhone† (Nepal), secondaryPhone, city†, address, companyRegistrationCertificate†, vatNumber† (unique, 9 digits), businessType (`manufacturer|distributor|retailer|importer|other`), status (`pending|active|suspended|rejected`), isLoginAllowed, verificationStatus, resetPasswordToken/Expire, rejectionReason, approvedBy/At, createdBy† ref User.
- **Product**: name†, slug (unique; **regenerated with a timestamp on every validate**), description† (required validator is *removed from the shared schema* the first time a draft is saved), packagingDescription, packageDocument, brand† ref, categories[ref], regularPrice†, specialOfferPrice, vendorRegularPrice, vendorSpecialOfferPrice, discountType (`percentage|amount`), discountValue, minPurchaseQuantity, stock, sku, attributeGroups[{parentAttribute{name,values}, childAttributes[{name,values,parentValueIndex}]}], attributes[{name,value}], images[], hasVariantImages, variants[{attributes(Mixed), images, stock, sku, price}], status (`active|inactive|draft|out-of-stock`), isDraft, approvalStatus (`pending|approved|rejected`, default approved), approvedBy/At, approvalNotes, vendor ref Vendor, crossSellProducts[], upSellProducts[], weight, dimensions{length,width,height}, estimatedDeliveryTime, expiryDate, videoLink, additionalNotes, rating, reviewCount, ratingDistribution(Map), metaTitle, metaDescription, metaTags, searchTags, createdBy. Virtuals: discountPercentage, effectivePrice, reviews.
- **Category**: name†, slug (unique), description, parentId, ancestors[], level, image, status, featured, productsCount, tags, keywords, metaTitle, metaDescription, createdBy. Virtual children.
- **Brand**: name†, slug (unique), description, picture, status, featured, tags, metaTitle, metaDescription, keywords, createdBy.
- **Attribute**: name†, values[], description, createdBy, updatedBy.
- **Cart**: user† ref, items[{product† ref, quantity† (min 1), attributes Map<String>, addedAt}]. Virtuals itemCount, totalValue.
- **Order**: orderNumber† (unique, `MB<yyyymmdd><6 random>`), user†, items[{product†, quantity†, price†, attributes}], subtotal†, shipping†, total†, shippingDetails{fullName†, email†, phone†, address†, city†, province†, clinicName, panNumber, orderNote}, paymentMethod† (`pay-later|pay-now`), paymentStatus (`pending|processing|paid|failed|refunded`), paymentScreenshot, orderStatus (`pending|processing|shipped|delivered|cancelled`), cancelReason/At/By, trackingNumber, estimatedDeliveryDate, vendors[ref **User**, but holds Vendor ids], subOrders[SubOrder] (schema present, never written: "Sub-order system removed").
- **FlashDeal**: productId (optional ref), productName†, brand† (string), productImage†, discountPercentage† (1–100), originalPrice†, flashPrice†, startDate†, endDate†, expiryDate, category (`New Product|Limited Stock|Seasonal Sale`), displayOrder, isActive, stock, description, createdBy†.
- **Review**: product†, user† (unique pair), rating† 1–5, title, comment†, status (`pending|approved|rejected`), flaggedForReview, helpful[], helpfulCount, reported[], reportReason, purchaseVerified, adminResponse{text, respondedBy, respondedAt}.
- **Chat**: participants[ref User], messages[{sender, content, messageType, fileUrl, isRead, createdAt}], lastMessage, isActive, chatType (`user-admin|vendor-admin`). Always pairs with the *first* admin found.
- **Notification**: type (`order|chat|system|review|product`), title†, message†, data (Mixed), isRead, recipient† ref User, createdBy.
- **Settings**: key† (`homepage|navigation|seo|social|contact|email`, unique), data (Mixed), heroSlides[{image†, link, order}], selectedProducts{featured[], newArrivals[]}, featuredCategories[], categorySections[], brandSections[], updatedBy. (No routes exist for `navigation` or `email`; those admin pages are UI-only stubs, as is `/admin/blog`.)
- **Media**: name, type, url, size, resizeOption, createdBy† ref User.
- **AuditLog**: action (enum lacks `CREATE_VENDOR`, so vendor-creation audit entries always fail validation; confirmed in the log), performedBy, targetUser (refPath), targetModel, details, ip, userAgent, timestamp.

## 3. Routes: every endpoint, its guard, and what it exposes

Guards: **open** = no auth; **P** = `protect` (User JWT); **P+A** = `protect` + `authorize('admin')`; **P+AV** = `protect` + `authorize('admin','vendor')` (only User documents with `role:'vendor'`; normal Vendor accounts cannot pass it); **PV** = `protectVendor` + `authorizeVendor` (Vendor JWT). Status codes are from the live sweep (anon / user / vendor / admin), with empty bodies.

| Route | Method | Guard | Exposes / does | Ownership / notes |
|---|---|---|---|---|
| /api/auth/register | POST | open | create user, send OTP | user created even when email send fails; 400 returned anyway |
| /api/auth/login | POST | open | JWT + profile | **no status / verification check**; no rate limit (40 bad logins → 40×401) |
| /api/auth/logout | GET | open | no-op | token not revoked |
| /api/auth/me, /profile | GET, PUT | P | own profile | profile update is allow-listed (good) |
| /api/auth/verify-email, resend-verification, forgot-password | POST | open | OTP / reset | user enumeration (404 "User not found"); accepts `{"$ne":null}` operator objects |
| /api/auth/reset-password/:token | PUT | open | reset | sha256 token, 10 min |
| /api/users, /:id/status | GET, PUT | P+A | all customers | blocking has no effect on login (see §8 #3) |
| /api/media | GET | P | **every** media item from every uploader | any customer can list all |
| /api/media/upload | POST | P | upload up to 10 MB per file | **any customer**; type check trusts client MIME (§8 #4) |
| /api/media/vendor/upload | POST | PV | same | |
| /api/media/:id | DELETE | P | delete | owner or admin (good) |
| /api/vendors/login, forgot-password, reset-password/:token | POST | open | vendor JWT | **ignores isLoginAllowed** (§8 #1) |
| /api/vendors/admin-login | POST | P+A | vendor JWT for any vendor | audited |
| /api/vendors/profile | GET, PUT | PV | own vendor doc | **PUT passes req.body straight to findByIdAndUpdate** (§8 #2) |
| /api/vendors/change-password, dashboard, reports | PUT, GET | PV | own data | dashboard/reports return customer names and order totals |
| /api/vendors, /:id | POST, GET, PUT | P+A | vendor CRUD | PUT is req.body passthrough (admin; can store plaintext password) |
| /api/categories, /slug/:slug, /:id | GET | open | active categories | |
| /api/categories/admin/list, /admin/:id, /admin/:id/deletion-preview | GET | P+A | all | |
| /api/categories | POST | P+A | create | 500 on missing name |
| /api/categories/vendor | POST | PV | vendor creates category | no approval step |
| /api/categories/:id, /:id/toggle-status | PUT, DELETE, PATCH | P+A | | |
| /api/brands (same shape as categories, incl. /vendor POST) | | open / P+A / PV | | vendor can create brands, no approval |
| /api/products, /slug/:slug, /:id, /:id/related | GET | open | approved active products | `search` is passed raw into `$regex` (500 on `[`; ReDoS-capable) |
| /api/products/admin/list, /admin/:id, POST /, PUT/DELETE /:id, toggle-status, drafts/list, /:id/publish | | P+AV | product CRUD | PUT is `{...req.body}` (admin-or-User-vendor); ownership check inverted when `vendor` populated (§8 #7) |
| /api/products/:id/approve | PATCH | P+A | approve, set price | |
| /api/products/vendor/list | GET | PV | vendor's products | |
| /api/products/vendor/:id | GET | PV | product | **403 on own products, 200 on admin products** (§8 #7) |
| /api/products/vendor | POST | PV | create | `...req.body`: vendor sets `regularPrice`, `rating`, `reviewCount`, `status` |
| /api/products/vendor/:id/inventory | PATCH | PV | set stock | **passes on any product without a vendor**, i.e. all admin products |
| /api/settings/homepage, seo, contact, social | GET | open | public settings | 404 on a fresh DB until an admin saves |
| /api/admin/settings/{homepage,seo,contact,social} | GET, POST | P+A | | **homepage GET 500 on a fresh DB** (invalid default) |
| /api/admin/settings/attributes, /:id | CRUD | P+A | | |
| /api/products/:productId/reviews | GET, POST | open, P | | |
| /api/reviews/:id, /helpful, /report; /api/user/reviews; /api/admin/reviews… | | open/P/P+A | | **every error path 500s**: `const { ApiError } = require(...)` on a default export |
| /api/wishlist, /:productId | GET, POST, DELETE | P | own | |
| /api/cart, /:itemId, /cleanup, /flash-deal/add | CRUD | P | own cart | quantity not type-checked (string concatenation) |
| /api/cart/admin/all, /admin/:userId | GET | P+A | all carts with user emails | |
| /api/search | GET | open | products/brands/categories | escaped regex (good) |
| /api/orders | POST, GET | P | create / own orders | price from DB (good); see §5 |
| /api/orders/:id | GET | P | order | owner / admin / (User-vendor in list). B→A's order = 403 (good) |
| /api/orders/:id/cancel | PATCH | P | cancel | owner/admin; **allowed after shipping** |
| /api/orders/vendor, /vendor/:id | GET | PV | orders containing the vendor's products | **full customer shipping details, every item (incl. other vendors') and order total** |
| /api/orders/admin/all, /:id/payment, /:id/status, /test-vendor-email | | P+A | | status not validated against enum before save |
| /api/chat, /message, /:chatId/read, /unread | | P | own chat with first admin | vendors (Vendor JWT) cannot use chat at all |
| /api/chat/admin, /admin/:chatId, /admin/:chatId/message | | P (role checked in controller) | | |
| /api/notifications, /unread-count, /:id/read, mark-all-read, DELETE | | P | own | |
| /api/notifications | POST | P | **any user can create a notification for any user id** with arbitrary title/message | phishing vector |
| /api/flash-deals, /categories, /:id | GET | open | | |
| /api/flash-deals/admin/list, POST, PUT /:id, DELETE /:id | | P+A | 5 MB images | |
| /api/test/test | GET | open | "Test function working" | |
| /api/test/test-order-email | POST | **open** | **sends a branded order-confirmation email to any `testEmail`** | spam / phishing relay |
| /uploads/* | GET | open | every uploaded file, incl. payment screenshots | static, no auth |

Live sweep: 107 endpoints × 4 roles (anonymous, customer, vendor, admin). Every guard behaved as declared. No route was reachable anonymously that should not be, except `/api/test/*`. Vendor tokens are rejected by `protect` and user tokens by `protectVendor`, so the two token types cannot be swapped, even though both are signed with the same `JWT_SECRET` and only the vendor token carries `type:'vendor'`. Tokens live in `localStorage` (`token`, `vendorToken`, plus `vendorData`), are sent as `Authorization: Bearer`, last `JWT_EXPIRE` (30 d in the test, and there is no default), and cannot be revoked: logout is a no-op.

## 4. Services and integrations

- **Email**: `backend/src/services/email.service.js`, raw axios POSTs to `https://api.brevo.com/v3/smtp/email` with `BREVO_API_KEY`. Templates are inline HTML strings with hard-coded colours and brand. Sends OTP, password reset (user + vendor), order alert to all admins, order confirmation to customer, per-vendor order alerts, vendor welcome (inline in `vendor.controller.js`).
- **Analytics**: GA4 `G-N8RT0KGZ62` and Meta Pixel `774780844933696`, hard-coded in `index.html`. `src/config/metaPixel.js` repeats the ID. Its `isPixelEnabled()` returns false *for that exact ID* and would throw anyway (`process` is undefined in the browser).
- **Payments**: none. Static Fonepay QR image + screenshot upload; admin sets `paymentStatus` by hand.
- **SMS**: none (`details.txt` requires it). **Realtime**: none. Chat and notifications poll with `setInterval` (`src/contexts/ChatContext.jsx:186,206`, `src/pages/admin/AdminChatPage.jsx:94`, `src/services/notificationService.js:59`). On every admin page the chat context calls the *user* chat endpoint and gets 403.
- **Image processing**: sharp resize (800×800 / 300×300, `contain`, white background) in `media.controller.js`.

## 5. How money flows (checkout traced end to end)

1. **Add to cart** `POST /api/cart {productId, quantity, attributes}`: stores product id, quantity and free-form attributes. No price is stored.
2. **Flash deal** `POST /api/cart/flash-deal/add {flashDealId}`: stores `attributes.price = flashPrice` on the cart line. The order step never reads it.
3. **Client display**: `src/contexts/CartContext.jsx:117-126` computes the effective price, and `src/pages/CheckoutPage.jsx:217-222` adds a hard-coded `shipping = 100`. Display only.
4. **Place order** `POST /api/orders` (multipart): the client sends **only** `shippingDetails` (JSON), `paymentMethod`, and an optional `paymentScreenshot`. Extra fields like `total:1` and `subtotal:1` were sent in the test and ignored.
5. **Server** (`backend/src/controllers/order.controller.js:44-280`): loads the cart, re-reads status and stock, computes each line's price from the **Product document**: `specialOfferPrice` if lower than `regularPrice`, else `regularPrice` less `discountValue` (percentage or amount). Then subtotal = Σ, shipping = 100, total = subtotal + 100. **The authoritative price is `Product.regularPrice` / `specialOfferPrice` / `discountValue` in MongoDB.** Client tampering cannot change it (confirmed: client `total:1` → server total 2,700).
6. Stock is decremented with `$inc` *after* the order is written, with no transaction and no conditional update, so two concurrent checkouts can oversell.
7. Payment: `pay-now` sets `paymentStatus:'processing'` **even with no screenshot**. An admin later marks it `paid`. `pay-later` becomes `paid` automatically when an admin marks the order `delivered`.
8. Cancellation restores stock via `product.save()`, which also regenerates the product's slug (§8 #6).

**Money defects found on this path:**
- Flash-deal prices are never charged. A deal with `flashPrice 100` on an 800 product was billed at 800 (T14).
- A flash deal with no linked product puts the deal id in `cart.items.product`, so checkout crashes with 500 `Cannot read properties of null (reading '_id')` (`order.controller.js:102`; T15b).
- Variant prices (`variants[].price`) are ignored.
- Vendors set `regularPrice` directly when creating a product. It is copied to `vendorRegularPrice` but **not removed**, so unless the admin changes it on approval, the vendor's number is the storefront price.
- Prices are floats (percentage discounts produce fractions). There is no currency field.

## 6. Where files live

| What | Written to | Served from |
|---|---|---|
| Media library (products, brands, categories, hero) | `backend/public/uploads/` (`media.controller.js`) | `express.static('/uploads')` (`index.js:30`) |
| Flash-deal images | `backend/public/uploads/flash-deals/` (`flashDeal.routes.js`) | same |
| Payment screenshots | **`/var/www/surgicalmartnepal/public/uploads/payments`, hard-coded** (`order.routes.js:12`); on Windows this resolves to `C:\var\www\…` | Apache alias in `apache-config.txt`; *not* served by Express unless the paths coincide |
| Committed in repo | `public/uploads/` (13 product images, a `permission_form.pdf`, 2 logos) and `backend/public/uploads/payments/` (**3 customer payment screenshots**: personal/financial data in source control) | |

## 7. Deployment (as found)

Three mutually inconsistent targets:
- **Netlify** (`netlify.toml`): frontend only, SPA redirect.
- **Vercel** (`vercel.json`): frontend static build + `backend/src/index.js` as a serverless function. This cannot work as written: local-disk uploads on a read-only filesystem, `app.listen` with a port-retry loop, and a mongoose connection per cold start.
- **VPS + Apache** (`apache-config.txt`): SPA from `/var/www/medical-bazzar/dist`, API proxied to `localhost:3001`, `/uploads` from `/var/www/surgicalmartnepal/public/uploads`. `fix-uploads.sh` copies uploads between `medical-bazzar` paths. `docs/vps_hosting.md` is an nginx + pm2 guide for a *different* site (dentalkartnepal) and includes sample DB credentials.
- No Dockerfile, no CI, no process manager config in the repo, no backups.
- **Env vars actually read** by the backend: `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRE`, `PORT`, `NODE_ENV`, `CLIENT_URL`, `PRODUCTION_URL`, `NETLIFY_URL`, `VERCEL_URL`, `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, plus `MONGO_URI` / `DATABASE_URL` in `backend/scripts/`. `.env.example` lists only `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `CLIENT_URL`. The frontend reads only `VITE_API_URL` (must include `/api`), and there is no frontend `.env.example`. If `VITE_API_URL` is unset, `getImageUrl()` throws (`src/lib/utils.js:36`).
- **Fresh-install blockers (confirmed):** without `JWT_EXPIRE` every login returns 400 `"expiresIn" should be a number of seconds or string representing a timespan`. `GET /api/admin/settings/homepage` returns 500 on an empty DB.

## 8. Defects, ranked

Severity: **C** critical, **H** high, **M** medium. "Live" = reproduced against the running backend.

| # | Sev | Defect | Where | Evidence |
|---|---|---|---|---|
| 1 | C | Vendor login ignores `isLoginAllowed`/`status`. The condition `!req.user?.role === 'admin'` is always false. The only enforcement is client-side `localStorage.vendorData` (`src/components/auth/VendorRoute.jsx:15`) | `backend/src/controllers/vendor.controller.js:269` | Live: suspended, login-disabled vendor got 200 + token |
| 2 | C | Vendor mass assignment: `PUT /api/vendors/profile` passes `req.body` to `findByIdAndUpdate`. A vendor can set `status:'active'`, `isLoginAllowed:true`, `verificationStatus:'verified'`, change `vatNumber`, `approvedBy`, or write a plaintext `password` (bypassing the hash, which then locks them out) | `vendor.controller.js:317-321` | Live: all four fields changed by the vendor |
| 3 | C | Blocked / unverified users keep full access. `login` checks neither `status` nor `isEmailVerified`; `protect` only checks the user exists | `auth.controller.js:86-124`, `middleware/auth.middleware.js:24-33` | Live: blocked user logged in (200) and old token still worked; unverified user logged in |
| 4 | C | Stored XSS via upload. Any logged-in customer can upload to `/api/media/upload`; the filter trusts the client-sent MIME type and keeps the original extension. `evil.html` sent as `image/png` with `resize=original` is saved and served as `text/html` from the API origin | `media.controller.js:41-61`, `index.js:30` | Live: `/uploads/…-evil.html` → `Content-Type: text/html` |
| 5 | H | Unauthenticated email relay: `POST /api/test/test-order-email {testEmail}` sends a branded order-confirmation email to any address. `/api/test` is mounted unconditionally | `routes/test.routes.js:9`, `index.js:51` | Live: reached the Brevo call (blocked only by the audit's dead proxy) |
| 6 | H | Product slug regenerated on **every save** (`pre('validate')` appends a fresh timestamp). Any stock update, order cancellation or draft publish changes the public URL, so old links and search-engine entries 404 | `backend/src/models/product.model.js:320-331` | Live: `admin-product-746482` → `admin-product-934102` after one inventory update; the old URL 404s |
| 7 | H | Vendor ownership checks are inverted: `product.vendor` is populated before `product.vendor.toString() !== req.user._id`, so a vendor is refused their own products and allowed products with no vendor (all admin products). The populated comparison is at lines 420, 582 and 615; the "no vendor ⇒ allowed" bypass is also at 642, 700 and 796 | `product.controller.js:409-420` | Live: vendor GET own product 403, admin product 200; vendor changed stock of an admin product |
| 8 | H | Checkout broken for unlinked flash deals (500), and flash prices never applied | `order.controller.js:100-148`, `cart.controller.js:448-452` | Live T14, T15b |
| 9 | H | Every review error path returns 500: `const { ApiError } = require('../utils/ApiError')` on a default export | `review.controller.js:4` | Live: `GET /api/reviews/<id>` → 500 "ApiError is not a constructor" |
| 10 | H | Vendors see full customer PII (name, email, phone, address) and the whole order (other vendors' items, totals), contrary to the stated requirement that vendors get no pricing | `order.controller.js:656-733, 393-425` | Live T17 |
| 11 | H | Secrets and personal data in logs: `createVendor` logs `req.body` including the plaintext password. `verifyEmail` logs email + OTP. Order creation logs admin and customer emails. Mail-send errors log vendor emails | `vendor.controller.js:71`, `auth.controller.js:112`, `order.controller.js:213,235` | Live: password and OTP found in the server log |
| 12 | H | No hardening: `cors()` with no origin list (`Access-Control-Allow-Origin: *`), no helmet (`X-Powered-By: Express`, no frame/CSP headers), no rate limiting on login/OTP/reset (a 6-digit OTP can be brute-forced), no compression, 50 MB JSON body limit | `index.js:18-22` | Live T21/T22 |
| 13 | M | Any user can create notifications for any user with arbitrary text | `notification.controller.js:106-115` | Live T11 |
| 14 | M | NoSQL operator injection: `{email:{"$ne":null}}` accepted by forgot-password / resend / verify (Mongoose `sanitizeFilter` off). Today this resets the first user's token rather than taking over the account | `auth.controller.js` | Live T20 |
| 15 | M | Raw user input in `$regex` on public product search (500 on `[`; catastrophic patterns accepted) and admin searches | `product.controller.js:127-129`, `brand.controller.js:63-65` | Live T19b |
| 16 | M | Fresh install cannot log in (`JWT_EXPIRE` undocumented). Admin homepage settings 500 on an empty DB | `user.model.js:122`, `settings.controller.js:29-31` | Live |
| 17 | M | User email regex rejects TLDs over 3 letters | `user.model.js:19-20` | Live: `admin@audit.test` rejected |
| 18 | M | Draft save permanently strips `required` validators from the shared Product schema for the whole process | `product.model.js` pre-validate | Code |
| 19 | M | Customer may cancel a shipped order (stock restored) | `order.controller.js:449-452` | Live T18 |
| 20 | M | Cart quantity not type-checked: `"2"` then `"3"` gives 23 (string concatenation), capped by stock | `cart.controller.js:111` | Live T24 |
| 21 | M | Cart cleanup removes the wrong items (keeps the first N, not the valid ones) | `cart.controller.js:62` | Code |
| 22 | M | Payment screenshots stored at a hard-coded absolute path, publicly served, 3 real ones committed | `order.routes.js:12`, `backend/public/uploads/payments/` | Repo |
| 23 | M | Admin drafts list calls `/products/admin/drafts/list`; the backend route is `/products/drafts/list` → 404 on every admin products page | `src/pages/admin/ProductsPage.jsx:130` | Live console |
| 24 | M | Vendor "view product" page uses the user API and bounces vendors to the customer `/login`; vendor profile route is a `<div>Profile</div>` stub | `src/App.jsx:295,300` | Live |
| 25 | M | Frontend runtime bombs: `require()` in browser code (`src/hooks/useMetaPixel.js:23-55`), `process.env` in browser code (`CheckoutPageEnhanced.jsx:317`, `metaPixel.js:52`, `PaymentErrorBoundary.jsx:112`), undefined `handleStatusChange` / `handleBlock` on the admin Customers page (`CustomersPage.jsx:67,74`: Block/Unblock buttons throw), conditional hooks in both `ProductCard.jsx` files | | Lint + code |
| 26 | M | `AuditLog` enum lacks `CREATE_VENDOR`, so vendor-creation audit entries always fail | `auditLog.model.js` | Live log |
| 27 | M | Stock decrement not atomic; oversell under concurrency | `order.controller.js:194-201` | Code |

## 9. Build, lint, install (Part B detail)

- **npm install.** Frontend: already installed on arrival ("up to date, 658 packages"); a clean `npm ci` of the original lockfile in the scratchpad took 54 s, 590 MB of `node_modules`, deprecations `inflight`, `glob@7`, `lodash.get`, `lodash.isequal`, `q`, `querystring`. Backend: 341 packages in 14 s, deprecations `inflight`, `har-validator`, `rimraf@3`, `glob@7`, `request`, `uuid@3`, `eslint@8`, `@humanwhocodes/*` (all via `@getbrevo/brevo` → `request` and `rewire`). No install errors.
- **npm audit (original lockfiles).** Frontend **40**: 4 critical (protobufjs, proxy-addr, swiper, websocket-driver), 21 high, 14 moderate, 1 low. Backend **27**: 4 critical (form-data, mongoose, proxy-addr, request), 13 high (incl. jws, nodemailer, sharp, axios, body-parser), 9 moderate, 1 low. A fresh resolve of the frontend *without* the 13 unused packages has **1** (swiper <12.1.2, critical). Most frontend findings come from the unused packages' dependency trees (firebase → grpc/protobufjs/websocket-driver; sequelize; swagger-ui-express → express stack; joi) plus a stale lockfile.
- **npm run build (original code).** Passed in **31.6 s**. Chunks over 200 KB:

  | File | Raw | Gzip |
  |---|---|---|
  | `index-*.js` (the only JS chunk) | 2,327.7 KB | 557.5 KB |
  | `SMlogo-*.jpeg` (header logo, every page) | 1,396.4 KB | (JPEG) |

  Under 200 KB: CSS 136.6 KB (22.3 KB gz), `fonepay-qr.jpeg` 93.8 KB. Source map 11.3 MB (sourcemaps on in production).
  Composition of the 2.33 MB, from the source map: app code 1,154 KB, recharts 276 KB (admin-only charts shipped to shoppers), react-dom 170 KB, swiper 104 KB, axios 58 KB, react-router 39 KB, lodash 37 KB, TanStack 36 KB. **The 13 unused packages contribute 0 bytes**: none of them is imported, so none reaches the bundle. Their cost is install size (~252 MB of the 590 MB `node_modules`) and 30+ audit findings.
  After the other session's changes (build at 13:28): 98 JS chunks, largest `AdminDashboard` 447.9 KB (117.4 gz), `index` 293.8 KB (86.2), `react-vendor` 226.6 KB (73.2), `radix` 175.5 KB (54.2).
- **npm run lint (original code).** **631 errors, 43 warnings** in 279 files. 485 errors are backend CommonJS linted with browser globals (`require` 223, `exports` 108, `process` 69, `module` 51). They are config noise, not bugs. Frontend `src/`: 143 errors / 43 warnings. Top rules: `no-unused-vars` 109, `react-hooks/exhaustive-deps` 28 (W), `react-hooks/rules-of-hooks` 16 (both ProductCard files), `no-undef` 15 (real runtime bugs, listed in §8 #25), `react-refresh/only-export-components` 13 (W).

## 10. Runtime results (Parts B16–B18)

- **Backend:** all 19 route groups answer. 500s: every review error path, `GET /api/admin/settings/homepage` on a fresh DB, `POST /api/categories` without a name, `/api/test/test-order-email`, product search with an invalid regex, checkout with an unlinked flash deal. 404 by design until data exists: public settings homepage/contact/social.
- **Frontend (built, modified code, Chromium in the app's browser pane):** all 72 paths loaded.
  - Public 24/24 render. `/cart`, `/checkout` and `/order-success` redirect to `/login` when signed out; `/checkout` with an empty cart redirects to `/cart`.
  - Account 10/10 render.
  - Admin 29/29 render (three needed more than 2.5 s). `/admin/invoice-print/:id` calls `window.print()` on load, which blocks the tab; expected behaviour, but it hung the automated run.
  - Vendor 15 paths: 12 render as intended. `/vendor/products/edit/:id` fails with 403 on the vendor's own product (§8 #7). `/vendor/products/:id` bounces to customer `/login`. `/vendor/profile` is a placeholder `<div>`.
  - Console errors seen: `Error loading chat: 403` on every admin page; `Error fetching draft products: 404` on `/admin/products`; `<path> attribute d: Expected arc flag` (malformed inline SVG) on admin pages; product page 404 after a slug change.
- **Page weight (modified build, localhost; compressed sizes computed from the served files):**

  | | Home `/` | Product `/product/:slug` |
  |---|---|---|
  | Requests | 36 (9 API, 6 third-party) | 33 |
  | JS (first-party) | 13 files, 864.9 KB raw / 264.1 KB gz | 13 files, 883.8 KB / 270.3 KB gz |
  | CSS | 4 files, 132.8 KB / 20.3 KB gz | 3 files, 128.7 KB / 19.6 KB gz |
  | Images | 9.4 KB logo + 38 KB `logo-main.png` + placeholder | same |
  | Fonts | 0 (none loaded) | 0 |
  | Third-party | gtag.js, fbevents.js 97 KB, Pixel config 54 KB, GA collect, FB tr, placehold.co | same |
  | DOMContentLoaded / load | 98 ms / 659 ms | 82 ms / 360 ms |
  | LCP | not measurable: the pane was hidden, so the browser did not paint until it was shown (paint entries reported 4.9 s, which is when the pane was shown, not real LCP). LCP element = header logo. | same |

  **On the original code** every page shipped 557.5 KB gzip JS + 22.3 KB gz CSS + the 1,396 KB header JPEG + 38 KB `logo-main.png`, ≈ 2.0 MB before third-party scripts and product images. That was not measured in a browser, because the original code was replaced before the browser pass.
  The test DB has no product images, so image weight in real use will be much higher than shown.

## 11. Verification of the prior static pass (Part A)

| # | Finding | Verdict | Evidence |
|---|---|---|---|
| 1 | Stack, ~205 files, 72 routes; backend ~64 files, 15 models, 19 groups | CONFIRMED | React 19.0.0, Vite 6.4.6, Tailwind 3.4.17, TanStack 5.83. 217 files originally (206 `.js`/`.jsx`), 72 `path` routes. Backend 65 files, 15 models, 19 mounts |
| 2 | Local disk, three multer configs, sharp, express.static, hard-coded payments path | CHANGED (detail) | Three configs and `/var/www/surgicalmartnepal/public/uploads/payments` confirmed (`order.routes.js:12`). Only `media.controller.js` uses sharp; flash-deal and payment uploads are not resized. Payment files are not under the static root |
| 3 | 13 packages never imported | CONFIRMED, then CHANGED | 0 imports each in original and current `src`. Another session removed `aws-sdk`, `firebase`, `sequelize`, `typeorm` (and `uuid`) at 13:18, so 9 of the 13 remain. Also unused: 6 Radix packages, `date-fns`, `lodash` (direct), `react-dnd` ×2, `slugify` |
| 4 | GA, Pixel, site-verification in `index.html`; Pixel ID in `metaPixel.js` | CONFIRMED | `index.html:7,11,17,30,38`; `src/config/metaPixel.js:15,53` (whose `isPixelEnabled()` returns false for that exact ID) |
| 5 | `cors()` open, no helmet/rate-limit/compression, `/api/test` always mounted | CONFIRMED | `index.js:22,51`; live `Access-Control-Allow-Origin: *`, `X-Powered-By: Express`, 40 bad logins all 401 |
| 6 | No gateway, no SMS, chat polls | CONFIRMED | enum `pay-later|pay-now`; static `src/assets/fonepay-qr.jpeg`; 4 `setInterval` pollers; no socket/SMS code |
| 7 | No tests; backend `npm test` exits 1 | CONFIRMED | no `*.test.*`/`*.spec.*`; exit 1 |
| 8 | `.env.example` missing 8 vars; frontend only `VITE_API_URL` | CONFIRMED (+2) | also `MONGO_URI` and `DATABASE_URL` in `backend/scripts/`. Missing `JWT_EXPIRE` breaks every login (live) |
| 9 | Inter/Poppins declared, never loaded | CONFIRMED | `tailwind.config.js:153-154`; the only `@font-face` in the built CSS is swiper-icons |
| 10 | Admin palette names don't match values; scrollbar `#00111e` fallback | CONFIRMED (+) | `tailwind.config.js:58-116`; scrollbar plugin also falls back to `#2a6f97`/`#3a93c7` (lines 287-298) |
| 11 | Colour class counts | CONFIRMED (±5%) | current `src`: admin-* 5,240 (4,429 are `admin-slate`), primary-* 868, secondary-* 73, accent-* 23, generic 3,089, blue-* 178 (190 with sky/indigo), 33 distinct hex (27 in JS/JSX) |
| 12 | Old-business traces | CONFIRMED (+) | `email.service.js:25` medicalbazarnepal.com; `API_DOCUMENTATION.md:488`; `Hero.jsx:9-17` dentalkart images; `package.json` "mbnepal"; clinicName (9 files) / panNumber (3). Also: `support@medicalbazzar.com` and `info@medicalbazzar.com.np` in UI, `MB` order prefix, `docs/vps_hosting.md` is a dentalkartnepal guide, `tatus` is a captured `git log`, 3 customer payment screenshots committed |
