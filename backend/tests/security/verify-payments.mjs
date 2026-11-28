// Manual QR payment ("pay now") checks: required proof, reuse of the same
// payment, metadata stripping, duplicate-order protection and the admin
// verification trail.
import fs from 'fs';
import { createRequire } from 'module';
const ids = JSON.parse(fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').pop());
const require = createRequire(process.argv[3] + '/package.json');
const sharp = require('sharp');
const B = process.env.TEST_API_URL || 'http://127.0.0.1:5055', PW = 'AuditPass123!';
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
async function rq(m, p, tok, body, headers = {}) {
  const h = { ...headers }; if (tok) h.Authorization = 'Bearer ' + tok; let b = body;
  if (body && !(body instanceof FormData)) { h['Content-Type'] = 'application/json'; b = JSON.stringify(body); }
  const r = await fetch(B + p, { method: m, headers: h, body: b }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t }
  return { s: r.status, j };
}
const login = async (e) => (await rq('POST', '/api/auth/login', null, { email: e, password: PW })).j.token;
const adm = await login('admin@example.com');
const A = await login('a@example.com');
const ship = { fullName: 'User A', email: 'a@example.com', phone: '9800000001', address: 'Street 1', city: 'K', province: 'bagmati' };
const image = (color, w = 20) => sharp({ create: { width: w, height: 20, channels: 3, background: color } }).png().toBuffer();
const fillCart = async () => { await rq('DELETE', '/api/cart', A); await rq('POST', '/api/cart', A, { productId: ids.p2, quantity: 1 }); };
const payNow = (file, name, reference, extra = {}) => {
  const fd = new FormData();
  fd.append('shippingDetails', JSON.stringify(ship));
  fd.append('paymentMethod', 'pay-now');
  if (reference !== undefined) fd.append('paymentReference', reference);
  if (file) fd.append('paymentScreenshot', new Blob([file], { type: name.endsWith('.png') ? 'image/png' : 'image/jpeg' }), name);
  return rq('POST', '/api/orders', A, fd, extra);
};
const stock = async () => (await rq('GET', `/api/products/admin/${ids.p2}`, adm)).j.data?.stock;

// Required inputs
await fillCart();
let r = await rq('POST', '/api/orders', A, { shippingDetails: ship, paymentMethod: 'free' });
check('unknown payment method rejected', r.s === 400, `status ${r.s}`);
r = await rq('POST', '/api/orders', A, { shippingDetails: ship, paymentMethod: 'pay-now' });
check('pay-now without a screenshot rejected', r.s === 400, `status ${r.s} ${r.j.message || ''}`);
const proofA = await image('#aa3366');
r = await payNow(proofA, 'proof.png');
check('pay-now without a transaction ID rejected', r.s === 400, `status ${r.s} ${r.j.message || ''}`);
r = await payNow(proofA, 'proof.png', '<b>x</b>');
check('transaction ID with odd characters rejected', r.s === 400, `status ${r.s}`);

// Valid pay-now order
const before = await stock();
r = await payNow(proofA, 'proof.png', 'fp 2026 0001');
const o1 = r.j.data;
check('valid pay-now order accepted', r.s === 201 && o1?.paymentStatus === 'processing', `status ${r.s} ${r.j.message || ''}`);
check('transaction ID stored normalised (upper case, no spaces)', o1?.paymentReference === 'FP20260001', o1?.paymentReference);
check('screenshot hash never sent to the browser', o1 && !('paymentProofHash' in o1));
check('payment history starts with the customer submission', o1?.paymentHistory?.length === 1 && o1.paymentHistory[0].byRole === 'customer');

// Reuse of the same payment
await fillCart();
r = await payNow(proofA, 'again.png', 'FP-NEW-0002');
check('same screenshot on a new order refused (409)', r.s === 409, `status ${r.s} ${r.j.message || ''}`);
r = await payNow(await image('#33aa66'), 'other.png', 'fp20260001');
check('same transaction ID on a new order refused (409)', r.s === 409, `status ${r.s}`);
check('refused orders did not take stock', (await stock()) === before - 1, `stock ${before} -> ${await stock()}`);

// Metadata (location, device) removed from the stored screenshot
await fillCart();
const withExif = await sharp({ create: { width: 30, height: 30, channels: 3, background: '#123456' } })
  .jpeg().withExif({ IFD0: { Copyright: 'secret-location', Artist: 'Customer phone' } }).toBuffer();
const exifIn = (await sharp(withExif).metadata()).exif;
r = await payNow(withExif, 'photo.jpg', 'EXIF-TEST-0003');
const o2 = r.j.data;
const link = (await rq('GET', `/api/orders/${o2?._id}`, A)).j.data?.order?.paymentScreenshot;
const stored = link ? Buffer.from(await (await fetch(B + link)).arrayBuffer()) : null;
const meta = stored ? await sharp(stored).metadata() : {};
check('uploaded photo had metadata', !!exifIn);
check('metadata stripped from the stored screenshot', r.s === 201 && stored && !meta.exif && !stored.includes('secret-location'), `exif ${meta.exif ? 'present' : 'none'}`);

// Retried checkout with the same Idempotency-Key creates one order
await fillCart();
const key = `order_test_${Date.now()}`;
const s0 = await stock();
const proofB = await image('#6633aa');
const [x1, x2] = await Promise.all([
  payNow(proofB, 'retry.png', 'RETRY-0004', { 'Idempotency-Key': key }),
  payNow(proofB, 'retry.png', 'RETRY-0004', { 'Idempotency-Key': key })
]);
const x3 = await payNow(proofB, 'retry.png', 'RETRY-0004', { 'Idempotency-Key': key });
const idsSeen = new Set([x1.j.data?._id, x2.j.data?._id, x3.j.data?._id].filter(Boolean));
check('same checkout sent 3 times gives one order', idsSeen.size === 1 && [x1.s, x2.s, x3.s].every(s => s === 200 || s === 201), `statuses ${x1.s}/${x2.s}/${x3.s}, ${idsSeen.size} order id(s)`);
check('stock taken once for the retried checkout', (await stock()) === s0 - 1, `stock ${s0} -> ${await stock()}`);
r = await payNow(proofB, 'retry.png', 'RETRY-0004', { 'Idempotency-Key': 'bad key!' });
check('malformed Idempotency-Key rejected', r.s === 400, `status ${r.s}`);

// Admin verification rules and audit trail
r = await rq('PATCH', `/api/orders/${o1?._id}/payment`, A, { paymentStatus: 'paid' });
check('customer cannot change payment status', r.s === 403, `status ${r.s}`);
r = await rq('PATCH', `/api/orders/${o1?._id}/payment`, adm, { paymentStatus: 'done' });
check('unknown payment status rejected', r.s === 400, `status ${r.s}`);
r = await rq('PATCH', `/api/orders/${o1?._id}/payment`, adm, { paymentStatus: 'failed' });
check('rejecting a payment needs a note', r.s === 400, `status ${r.s} ${r.j.message || ''}`);
r = await rq('PATCH', `/api/orders/${o1?._id}/payment`, adm, { paymentStatus: 'paid', note: 'Found FP20260001 in merchant account' });
const v = r.j.data || {};
check('admin marks payment paid; verifier and time recorded', r.s === 200 && v.paymentStatus === 'paid' && v.paymentVerifiedBy && v.paymentVerifiedAt, `status ${r.s}`);
check('history records who changed it, from what, and why', v.paymentHistory?.length === 2 && v.paymentHistory[1].from === 'processing' && v.paymentHistory[1].note && v.paymentHistory[1].by, JSON.stringify(v.paymentHistory?.[1] && { from: v.paymentHistory[1].from, status: v.paymentHistory[1].status, by: v.paymentHistory[1].by?.name || v.paymentHistory[1].by }));
r = await rq('PATCH', `/api/orders/${o1?._id}/payment`, adm, { paymentStatus: 'pending' });
check('undoing a confirmed payment needs a note', r.s === 400, `status ${r.s}`);
r = await rq('PATCH', `/api/orders/${o1?._id}/payment`, adm, { paymentStatus: 'paid', note: 'x' });
check('setting the same status again rejected', r.s === 400, `status ${r.s}`);

// A cancelled order's payment may be used again (e.g. customer re-orders)
await rq('PATCH', `/api/orders/${o2?._id}/cancel`, adm, { cancelReason: 'test' });
await fillCart();
r = await payNow(withExif, 'photo.jpg', 'EXIF-TEST-0003');
check('proof from a cancelled order can be used for a new order', r.s === 201, `status ${r.s} ${r.j.message || ''}`);

await rq('DELETE', '/api/cart', A);
console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail > 0 ? 1 : 0;
