// Security regression check for the Phase 1 fixes (docs/AUDIT.md section 8).
// Usage (throwaway MongoDB on port 27099; the seed DROPS database smaudit there):
//   node tests/security/seed.cjs <backend dir> > seed.out
//   NODE_ENV=production PORT=5055 MONGODB_URI=mongodb://127.0.0.1:27099/smaudit JWT_SECRET=test CORS_ORIGINS=http://localhost:5173 node src/index.js
//   node tests/security/verify.mjs seed.out <backend dir> state.json
import fs from 'fs';
import { createRequire } from 'module';
const ids = JSON.parse(fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').pop());
const require = createRequire(process.argv[3] + '/package.json');
const sharp = require('sharp');
const B = process.env.TEST_API_URL || 'http://127.0.0.1:5055', PW = 'AuditPass123!';
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
async function rq(m, p, tok, body, extraH = {}) {
  const h = { ...extraH }; if (tok) h.Authorization = 'Bearer ' + tok; let b = body;
  if (body && !(body instanceof FormData)) { h['Content-Type'] = 'application/json'; b = JSON.stringify(body); }
  const r = await fetch(B + p, { method: m, headers: h, body: b }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t }
  return { s: r.status, j, h: r.headers };
}
const login = (p, e, pw = PW) => rq('POST', p, null, { email: e, password: pw });

const adm = (await login('/api/auth/login', 'admin@example.com')).j.token;
const A = (await login('/api/auth/login', 'a@example.com')).j.token;
const Bt = (await login('/api/auth/login', 'b@example.com')).j.token;
const V1 = (await login('/api/vendors/login', 'v1@example.com')).j.token;
check('normal logins still work (admin, user A, user B, vendor 1)', !!(adm && A && Bt && V1));

// 1. suspended vendor
let r = await login('/api/vendors/login', 'v2@example.com');
check('#1 suspended / login-disabled vendor cannot log in', r.s === 403 && !r.j.token, `status ${r.s}`);

// token swap
r = await rq('GET', '/api/auth/me', V1); const r2 = await rq('GET', '/api/vendors/profile', A);
check('vendor token rejected on user routes, user token rejected on vendor routes', r.s === 401 && r2.s === 401, `${r.s} / ${r2.s}`);

// 2. vendor mass assignment
r = await rq('PUT', '/api/vendors/profile', V1, { name: 'Vendor One Renamed', status: 'suspended', isLoginAllowed: false, verificationStatus: 'verified', vatNumber: '111111111', password: 'plaintextpw1' });
const d = r.j.data || {};
check('#2 vendor can edit own name', r.s === 200 && d.name === 'Vendor One Renamed', `status ${r.s}`);
check('#2 vendor cannot change status / login flag / verification / VAT', d.status === 'active' && d.isLoginAllowed === true && d.verificationStatus !== 'verified' && d.vatNumber === '123456789',
  JSON.stringify({ status: d.status, isLoginAllowed: d.isLoginAllowed, verificationStatus: d.verificationStatus, vat: d.vatNumber }));
r = await login('/api/vendors/login', 'v1@example.com');
check('#2 vendor password not overwritten through profile', r.s === 200, `login with original password: ${r.s}`);

// admin impersonation still works for a suspended vendor
r = await rq('POST', '/api/vendors/admin-login', adm, { email: 'v2@example.com' });
const r3 = r.j.token ? await rq('GET', '/api/vendors/profile', r.j.token) : { s: 0 };
check('admin "login as vendor" still works for a suspended vendor', r.s === 200 && r3.s === 200, `${r.s} / ${r3.s}`);

// suspending takes effect on existing token
await rq('PUT', `/api/vendors/${ids.v1}`, adm, { isLoginAllowed: false });
r = await rq('GET', '/api/vendors/profile', V1);
check('#1 disabling a vendor blocks their existing token', r.s === 403, `status ${r.s}`);
await rq('PUT', `/api/vendors/${ids.v1}`, adm, { isLoginAllowed: true });
check('re-enabling the vendor restores access', (await rq('GET', '/api/vendors/profile', V1)).s === 200);

// 3. blocked user
await rq('PUT', `/api/users/${ids.b}/status`, adm, { status: 'blocked' });
r = await login('/api/auth/login', 'b@example.com'); const r4 = await rq('GET', '/api/auth/me', Bt);
check('#3 blocked user cannot log in', r.s === 403, `status ${r.s}`);
check('#3 blocked user\'s existing token stops working', r4.s === 403, `status ${r4.s}`);

// 4. uploads
const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#ffffff' } }).png().toBuffer();
const up = async (tok, content, type, name) => { const fd = new FormData(); fd.append('files', new Blob([content], { type }), name); return rq('POST', '/api/media/upload', tok, fd); };
r = await up(A, png, 'image/png', 'ok.png');
check('#4 customers cannot upload to the media library', r.s === 403, `status ${r.s}`);
r = await up(adm, '<script>alert(1)</script>', 'image/png', 'evil.html');
check('#4 .html upload rejected even when labelled image/png', r.s === 400, `status ${r.s}`);
r = await up(adm, '<script>alert(1)</script>', 'image/png', 'evil.png');
check('#4 HTML disguised as .png rejected by content check', r.s === 400, `status ${r.s} ${r.j.error || ''}`);
r = await up(adm, png, 'image/png', '../../My Photo!.png');
const url = r.j.data?.[0]?.url;
check('#4 admin can still upload a real image', r.s === 201 && !!url, url);
if (url) {
  const s3 = process.env.STORAGE_DRIVER === 's3';
  const g = await fetch(url.startsWith('http') ? url : B + url);
  if (s3) {
    // Cloud storage serves the file itself; the type it stored must be the real one
    check('#4 uploaded image served from cloud storage as image/png', g.status === 200 && g.headers.get('content-type') === 'image/png', `${g.status} ${g.headers.get('content-type')}`);
  } else {
    check('#4 uploads served with nosniff', g.headers.get('x-content-type-options') === 'nosniff' && g.headers.get('content-type') === 'image/png', `${g.headers.get('content-type')}`);
  }
  check('#4 traversal stripped from file name', !url.includes('..') && (s3 ? url.startsWith(process.env.S3_PUBLIC_URL) : url.startsWith('/uploads/')), url);
}
r = await rq('GET', '/api/media', A);
check('customers cannot list the media library', r.s === 403, `status ${r.s}`);

// 5. test route
r = await rq('POST', '/api/test/test-order-email', null, { testEmail: 'victim@example.com' });
check('#5 /api/test is gone in production', r.s === 404, `status ${r.s}`);

// 13. notifications
r = await rq('POST', '/api/notifications', A, { type: 'order', title: 'Payment failed', message: 'x', recipientId: ids.admin });
check('#13 customer cannot target a notification at a chosen user', r.s === 403, `status ${r.s}`);
r = await rq('POST', '/api/notifications', A, { type: 'order', title: 'New Order Received', message: 'A new order has been placed' });
check('customer order notification to admins still works', r.s === 201, `status ${r.s}`);

// 10. vendor order view
await rq('DELETE', '/api/cart', A);
await rq('POST', '/api/cart', A, { productId: ids.p1, quantity: 1 });
await rq('POST', '/api/cart', A, { productId: ids.p2, quantity: 2 });
r = await rq('POST', '/api/orders', A, { shippingDetails: { fullName: 'User A', email: 'a@example.com', phone: '9800000001', address: 'Street 1', city: 'K', province: 'B' }, paymentMethod: 'pay-later' });
const ord = r.j.data;
check('checkout still works', r.s === 201 && !!ord?._id, `status ${r.s} total ${ord?.total}`);
r = await rq('GET', '/api/orders/vendor', V1);
const vo = r.j.data?.orders?.find(o => o._id === ord?._id);
const leaks = vo ? ['total', 'subtotal', 'shipping', 'user', 'paymentScreenshot', 'paymentStatus'].filter(k => k in vo) : ['(order missing)'];
check('#10 vendor list has no totals, payment data or customer account', r.s === 200 && leaks.length === 0, leaks.join(', ') || 'clean');
check('#10 vendor list has no customer email/phone', vo && !vo.shippingDetails?.email && !vo.shippingDetails?.phone, JSON.stringify(vo?.shippingDetails));
check('#10 vendor sees only their own items, without prices', vo && vo.items.length === 1 && vo.items.every(i => !('price' in i)), `${vo?.items?.length} item(s)`);
r = await rq('GET', `/api/orders/vendor/${ord?._id}`, V1);
const vd = r.j.data || {};
check('#10 vendor order detail scoped the same way', r.s === 200 && !('total' in vd) && vd.items?.length === 1 && !vd.shippingDetails?.phone && vd.shippingDetails?.address === 'Street 1', `status ${r.s}`);
r = await rq('GET', `/api/orders/${ord?._id}`, adm);
check('admin still sees the full order', r.s === 200 && (r.j.data?.order?.total ?? r.j.data?.total) > 0, `status ${r.s}`);

// 15. regex
r = await rq('GET', '/api/products?search=%5B'); const r5 = await rq('GET', '/api/products?search=(a%2B)%2B%24');
check('#15 search with "[" and "(a+)+$" no longer errors', r.s === 200 && r5.s === 200, `${r.s} / ${r5.s}`);
r = await rq('GET', '/api/products?search=Admin');
check('plain product search still finds products', r.s === 200 && JSON.stringify(r.j).includes('Admin Product'), `status ${r.s}`);

// 14. operator injection
r = await rq('POST', '/api/auth/forgot-password', null, { email: { $ne: null } });
check('#14 {"$ne": null} no longer matches a user', r.s !== 200, `status ${r.s} ${r.j.error || r.j.message || ''}`);

// 12. headers
r = await fetch(B + '/api/products', { headers: { Origin: 'https://evil.example' } });
check('#12 foreign origin gets no CORS allow header', !r.headers.get('access-control-allow-origin'), String(r.headers.get('access-control-allow-origin')));
const r6 = await fetch(B + '/api/products', { headers: { Origin: 'http://localhost:5173' } });
check('#12 the storefront origin is allowed', r6.headers.get('access-control-allow-origin') === 'http://localhost:5173');
check('#12 helmet headers present, X-Powered-By gone', !r.headers.get('x-powered-by') && !!r.headers.get('x-frame-options'), `x-frame-options ${r.headers.get('x-frame-options')}`);

// smoke
for (const [p, tok] of [['/api/categories'], ['/api/brands'], ['/api/flash-deals'], ['/api/orders', adm], ['/api/cart', A], ['/api/media', adm], ['/api/vendors/dashboard', V1], ['/api/notifications', adm], ['/api/users', adm]]) {
  const x = await rq('GET', p, tok); check(`smoke GET ${p}`, x.s === 200, `status ${x.s}`);
}

// 12. rate limit (last: it locks this IP out of auth routes for 15 min)
const codes = {}; for (let i = 0; i < 40; i++) { const x = await login('/api/auth/login', 'admin@example.com', 'wrong' + i); codes[x.s] = (codes[x.s] || 0) + 1; }
check('#12 repeated bad logins get rate limited', (codes[429] || 0) > 0, JSON.stringify(codes));

console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail > 0 ? 1 : 0;
if (process.argv[4]) fs.writeFileSync(process.argv[4], JSON.stringify({ uploaded: url, order: ord?._id }));
