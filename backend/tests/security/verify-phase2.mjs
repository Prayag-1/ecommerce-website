// Regression check for the Phase 2 correctness fixes (docs/AUDIT.md section 8).
// Same setup as verify.mjs (throwaway MongoDB on 27099, backend on 5055):
//   node tests/security/seed.cjs <backend dir> > seed.out
//   node tests/security/verify-phase2.mjs seed.out <backend dir>
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const ids = JSON.parse(fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').pop());
const backendDir = process.argv[3];
const require = createRequire(backendDir + '/package.json');
const sharp = require('sharp');
const B = process.env.TEST_API_URL || 'http://127.0.0.1:5055', PW = 'AuditPass123!';
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
async function rq(m, p, tok, body) {
  const h = {}; if (tok) h.Authorization = 'Bearer ' + tok; let b = body;
  if (body && !(body instanceof FormData)) { h['Content-Type'] = 'application/json'; b = JSON.stringify(body); }
  const r = await fetch(B + p, { method: m, headers: h, body: b }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t }
  return { s: r.status, j, h: r.headers };
}
const login = (p, e) => rq('POST', p, null, { email: e, password: PW });
const adm = (await login('/api/auth/login', 'admin@example.com')).j.token;
const A = (await login('/api/auth/login', 'a@example.com')).j.token;
const V1 = (await login('/api/vendors/login', 'v1@example.com')).j.token;
const ship = { fullName: 'User A', email: 'a@example.com', phone: '9800000001', address: 'Street 1', city: 'K', province: 'B' };
const getProduct = async (id) => (await rq('GET', `/api/products/admin/${id}`, adm)).j.data;
const clearCart = () => rq('DELETE', '/api/cart', A);

// #6 slug stays the same after an update
await rq('PATCH', `/api/products/vendor/${ids.p2}/inventory`, V1, { stock: 9 });
await rq('PUT', `/api/products/${ids.p1}`, adm, { stock: 6 });
let r = await rq('GET', `/api/products/slug/${ids.p1slug}`);
check('#6 product URL still works after an update', r.s === 200, `status ${r.s}`);
check('#6 slug unchanged', (await getProduct(ids.p1))?.slug === ids.p1slug);

// #7 vendor ownership
r = await rq('GET', `/api/products/vendor/${ids.p2}`, V1); const r2 = await rq('GET', `/api/products/vendor/${ids.p1}`, V1);
check('#7 vendor can open their own product', r.s === 200, `status ${r.s}`);
check('#7 vendor cannot open an admin product', r2.s === 403, `status ${r2.s}`);
r = await rq('PATCH', `/api/products/vendor/${ids.p1}/inventory`, V1, { stock: 1 });
check('#7 vendor cannot change stock of an admin product', r.s === 403, `status ${r.s}`);
r = await rq('PUT', `/api/products/vendor/${ids.p2}`, V1, { name: 'Vendor One Product v2', regularPrice: 1, rating: 5, reviewCount: 999, approvalStatus: 'approved', vendor: ids.v2 });
const vp = r.j.data || {};
check('#7 vendor can edit their own product (new vendor route)', r.s === 200 && vp.name === 'Vendor One Product v2', `status ${r.s}`);
check('vendor edit keeps selling price, stores the vendor price as a proposal', vp.regularPrice === 500 && vp.vendorRegularPrice === 1, `regular ${vp.regularPrice}, proposal ${vp.vendorRegularPrice}`);
check('vendor edit cannot set rating, approval or owner', vp.rating !== 5 && vp.approvalStatus === 'pending' && String(vp.vendor?._id || vp.vendor) === ids.v1,
  JSON.stringify({ rating: vp.rating, approval: vp.approvalStatus }));
r = await rq('PATCH', `/api/products/vendor/${ids.p2}/toggle-status`, V1);
check('vendor toggle-status works (new vendor route)', r.s === 200, `status ${r.s}`);
await rq('PATCH', `/api/products/vendor/${ids.p2}/toggle-status`, V1);
await rq('PUT', `/api/products/${ids.p2}`, adm, { approvalStatus: 'approved', status: 'active' });

// #18 drafts
r = await rq('POST', '/api/products', adm, { name: 'Draft no desc', status: 'draft', brand: ids.brand, categories: [ids.cat] });
check('#18 draft can be saved without description/price', r.s === 201, `status ${r.s}`);
r = await rq('POST', '/api/products', adm, { name: 'Live no desc', status: 'active', brand: ids.brand, categories: [ids.cat] });
check('#18 after a draft save, a live product still needs description/price', r.s === 400, `status ${r.s}`);

// #9 reviews
r = await rq('GET', '/api/reviews/6b0000000000000000000000');
check('#9 missing review returns 404, not 500', r.s === 404, `status ${r.s}`);

// #16 settings on a fresh database
r = await rq('GET', '/api/admin/settings/homepage', adm);
check('#16 admin homepage settings load on a fresh install', r.s === 200, `status ${r.s}`);

// #17 email with a long domain ending
r = await rq('POST', '/api/auth/register', null, { name: 'Store User', email: 'shopper@example.store', password: 'abcdef12' });
// (in the test setup outgoing email is blocked, so sign-up can still fail when
// sending the code; what matters is that the address itself is accepted)
check('#17 sign-up accepts emails like name@example.store', r.s === 201 || r.s === 200 || !/valid email/i.test(r.j.error || r.j.message || ''), `status ${r.s} ${r.j.error || ''}`);

// #20 cart quantity
await clearCart();
await rq('POST', '/api/cart', A, { productId: ids.p2, quantity: '2' });
r = await rq('POST', '/api/cart', A, { productId: ids.p2, quantity: '3' });
const q = r.j.data?.items?.find(i => (i.product?._id || i.product) === ids.p2)?.quantity;
check('#20 "2" then "3" adds up to 5, not 23', q === 5, `quantity ${q}`);
r = await rq('POST', '/api/cart', A, { productId: ids.p2, quantity: -5 }); const r3 = await rq('POST', '/api/cart', A, { productId: ids.p2, quantity: 'abc' });
check('#20 negative or non-numeric quantity rejected', r.s === 400 && r3.s === 400, `${r.s} / ${r3.s}`);

// #21 cart cleanup keeps the right items
await clearCart();
await rq('POST', '/api/cart', A, { productId: ids.p1, quantity: 1 });
await rq('POST', '/api/cart', A, { productId: ids.p2, quantity: 1 });
await rq('PATCH', `/api/products/${ids.p1}/toggle-status`, adm);
r = await rq('GET', '/api/cart', A);
const left = (r.j.data?.items || []).map(i => i.product?._id);
check('#21 deactivating the first cart item removes that item, not the other', left.length === 1 && left[0] === ids.p2, JSON.stringify(left));
await rq('PATCH', `/api/products/${ids.p1}/toggle-status`, adm);

// #8 flash deals
await clearCart();
r = await rq('POST', '/api/cart/flash-deal/add', A, { flashDealId: ids.fd1, quantity: 1 });
check('#8 unlinked flash deal cannot be added to the cart', r.s === 400, `status ${r.s}`);
r = await rq('POST', '/api/cart/flash-deal/add', A, { flashDealId: ids.fd2, quantity: 1 });
check('linked flash deal can be added', r.s === 200, `status ${r.s}`);
r = await rq('POST', '/api/orders', A, { shippingDetails: ship, paymentMethod: 'pay-later' });
const fo = r.j.data;
check('#8 checkout charges the flash price (100, not 800)', r.s === 201 && fo?.items?.[0]?.price === 100 && fo?.total === 200, `status ${r.s} price ${fo?.items?.[0]?.price} total ${fo?.total}`);
await rq('POST', '/api/cart/flash-deal/add', A, { flashDealId: ids.fd2, quantity: 1 });
const past = (d) => new Date(Date.now() - d * 864e5).toISOString();
await rq('PUT', `/api/flash-deals/${ids.fd2}`, adm, { startDate: past(2), endDate: past(1) });
r = await rq('POST', '/api/orders', A, { shippingDetails: ship, paymentMethod: 'pay-later' });
check('#8 ended flash deal is refused at checkout', r.s === 400, `status ${r.s} ${r.j.message || ''}`);
r = await rq('POST', '/api/orders', A, { shippingDetails: ship, paymentMethod: 'pay-later' });
check('#8 retry is charged the normal price', r.s === 201 && r.j.data?.items?.[0]?.price === 800, `status ${r.s} price ${r.j.data?.items?.[0]?.price}`);
r = await rq('POST', '/api/cart/flash-deal/add', A, { flashDealId: ids.fd2, quantity: 1 });
check('#8 ended flash deal cannot be added to the cart', r.s === 400, `status ${r.s}`);

// #19 cancellation rules
await clearCart();
await rq('POST', '/api/cart', A, { productId: ids.p2, quantity: 2 });
const before = (await getProduct(ids.p2))?.stock;
r = await rq('POST', '/api/orders', A, { shippingDetails: ship, paymentMethod: 'pay-later' });
const o2 = r.j.data;
const afterOrder = (await getProduct(ids.p2))?.stock;
check('#27 stock goes down by the ordered quantity', afterOrder === before - 2, `${before} -> ${afterOrder}`);
await rq('PATCH', `/api/orders/${o2?._id}/status`, adm, { orderStatus: 'shipped' });
r = await rq('PATCH', `/api/orders/${o2?._id}/cancel`, A, { cancelReason: 'x' });
check('#19 customer cannot cancel a shipped order', r.s === 400, `status ${r.s}`);
r = await rq('PATCH', `/api/orders/${o2?._id}/cancel`, adm, { cancelReason: 'return' });
const afterCancel = (await getProduct(ids.p2))?.stock;
check('#19 admin can cancel it, and stock is returned', r.s === 200 && afterCancel === before, `status ${r.s}, stock ${afterCancel}`);

// #27 two simultaneous orders for the last unit
const lone = (await rq('POST', '/api/products', adm, { name: 'Last Unit', description: 'd', brand: ids.brand, categories: [ids.cat], regularPrice: 50, stock: 1, status: 'active', approvalStatus: 'approved' })).j.data;
await clearCart(); await rq('DELETE', '/api/cart', adm);
await rq('POST', '/api/cart', A, { productId: lone._id, quantity: 1 });
await rq('POST', '/api/cart', adm, { productId: lone._id, quantity: 1 });
const [x1, x2] = await Promise.all([
  rq('POST', '/api/orders', A, { shippingDetails: ship, paymentMethod: 'pay-later' }),
  rq('POST', '/api/orders', adm, { shippingDetails: { ...ship, email: 'admin@example.com' }, paymentMethod: 'pay-later' })
]);
const loneStock = (await getProduct(lone._id))?.stock;
check('#27 only one of two simultaneous orders gets the last unit', [x1.s, x2.s].sort().join(',') === '201,400' && loneStock === 0, `statuses ${x1.s}/${x2.s}, stock ${loneStock}`);

// #22 payment screenshots
await clearCart();
await rq('POST', '/api/cart', A, { productId: ids.p2, quantity: 1 });
const fd = new FormData();
fd.append('shippingDetails', JSON.stringify(ship)); fd.append('paymentMethod', 'pay-now'); fd.append('paymentReference', 'TXN-FAKE-0001');
fd.append('paymentScreenshot', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'proof.png');
r = await rq('POST', '/api/orders', A, fd);
check('#22 fake image rejected as payment proof', r.s === 400, `status ${r.s}`);
const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#00ff00' } }).png().toBuffer();
const fd2 = new FormData();
fd2.append('shippingDetails', JSON.stringify(ship)); fd2.append('paymentMethod', 'pay-now'); fd2.append('paymentReference', 'TXN-PHASE2-0001');
fd2.append('paymentScreenshot', new Blob([png], { type: 'image/png' }), 'proof.png');
r = await rq('POST', '/api/orders', A, fd2);
const po = r.j.data;
check('pay-now checkout with a real screenshot works', r.s === 201 && String(po?.paymentScreenshot).startsWith('/api/orders/'), `status ${r.s} ${String(po?.paymentScreenshot).slice(0, 40)}`);
r = await rq('GET', `/api/orders/${po?._id}`, A);
const link = r.j.data?.order?.paymentScreenshot;
const img = link ? await fetch(B + link) : null;
check('#22 signed link shows the screenshot', img?.status === 200 && img.headers.get('content-type') === 'image/png', `status ${img?.status}`);
const noSig = await fetch(`${B}/api/orders/${po?._id}/payment-screenshot`);
const badSig = await fetch(`${B}/api/orders/${po?._id}/payment-screenshot?sig=abc`);
check('#22 screenshot not reachable without a valid signature', noSig.status === 403 && badSig.status === 403, `${noSig.status} / ${badSig.status}`);
if (process.env.STORAGE_DRIVER === 's3') {
  // In cloud storage the proof must be under the private prefix and not readable publicly
  const keys = await (await fetch(`${process.env.TEST_FAKE_S3_URL}/__keys`)).json();
  const proof = keys.filter(k => k.includes('/private/payments/'));
  const name = proof[0]?.split('/').pop();
  const pub = name ? await fetch(`${process.env.S3_PUBLIC_URL}/public/payments/${name}`) : null;
  check('#22 screenshot stored under the private prefix, not public', proof.length === 1 && pub?.status === 404, `${proof.length} object(s), public URL ${pub?.status}`);
} else {
  const paymentDir = process.env.PAYMENT_UPLOAD_DIR || path.join(backendDir, 'private/payments');
  const files = fs.existsSync(paymentDir) ? fs.readdirSync(paymentDir) : [];
  const pub = files[0] ? await fetch(`${B}/uploads/payments/${files[0]}`) : null;
  check('#22 screenshot stored privately, not under /uploads', files.length === 1 && pub?.status === 404, `${files.length} file(s), public URL ${pub?.status}`);
}
r = await rq('GET', '/api/orders/admin/all', adm);
const adminLink = (r.j.data?.orders || []).find(o => o._id === po?._id)?.paymentScreenshot;
check('admin order list also gets a working link', adminLink && (await fetch(B + adminLink)).status === 200);

// #26 vendor creation audit entry
r = await rq('POST', '/api/vendors', adm, { name: 'Vendor Three', email: 'v3@example.com', password: 'abcdef12', primaryPhone: '9800000013', city: 'K', companyRegistrationCertificate: 'x', vatNumber: '555555555' });
check('#26 admin can create a vendor', r.s === 201 || r.s === 200, `status ${r.s} ${r.j.error || ''}`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail > 0 ? 1 : 0;
