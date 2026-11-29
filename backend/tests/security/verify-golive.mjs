// Go-live fixes: password-reset / resend answers don't reveal accounts,
// customers can resend payment proof after a rejection, rejected payments that
// are never resubmitted get cancelled, and payment emails are built correctly.
import fs from 'fs';
import { createRequire } from 'module';
const ids = JSON.parse(fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').pop());
const backendDir = process.argv[3];
const require = createRequire(backendDir + '/package.json');
const sharp = require('sharp');
const mongoose = require('mongoose');
const B = process.env.TEST_API_URL || 'http://127.0.0.1:5055', PW = 'AuditPass123!';
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
async function rq(m, p, tok, body) {
  const h = {}; if (tok) h.Authorization = 'Bearer ' + tok; let b = body;
  if (body && !(body instanceof FormData)) { h['Content-Type'] = 'application/json'; b = JSON.stringify(body); }
  const r = await fetch(B + p, { method: m, headers: h, body: b }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t }
  return { s: r.status, j };
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

await mongoose.connect(process.env.TEST_MONGODB_URI);
const db = mongoose.connection.db;
await db.collection('products').updateOne({ _id: new mongoose.Types.ObjectId(ids.p2) }, { $set: { stock: 50 } });

// 1. Forgot password / resend code give the same answer for any email
const known = await rq('POST', '/api/auth/forgot-password', null, { email: 'a@example.com' });
const unknown = await rq('POST', '/api/auth/forgot-password', null, { email: 'nobody-here@example.com' });
check('forgot password: same status for known and unknown email', known.s === 200 && unknown.s === 200, `${known.s}/${unknown.s}`);
check('forgot password: same message for known and unknown email', known.j.message && known.j.message === unknown.j.message, known.j.message);
const vKnown = await rq('POST', '/api/vendors/forgot-password', null, { email: 'v1@example.com' });
const vUnknown = await rq('POST', '/api/vendors/forgot-password', null, { email: 'no-vendor@example.com' });
check('vendor forgot password: same answer for known and unknown email', vKnown.s === vUnknown.s && JSON.stringify(vKnown.j) === JSON.stringify(vUnknown.j), `${vKnown.s}/${vUnknown.s}`);
const rKnown = await rq('POST', '/api/auth/resend-verification', null, { email: 'a@example.com' });
const rUnknown = await rq('POST', '/api/auth/resend-verification', null, { email: 'nobody-here@example.com' });
check('resend code: same answer for verified, unknown email', rKnown.s === 200 && rUnknown.s === 200 && rKnown.j.message === rUnknown.j.message, `${rKnown.s}/${rUnknown.s}`);

// Sign-up still works when the code email can't be sent (email is blocked in
// tests), and an unverified account can sign up again for a new code
const signup = { name: 'New Person', email: `new-${Date.now()}@example.com`, phone: '9811111111', password: 'abcdefgh1' };
let s1 = await rq('POST', '/api/auth/register', null, signup);
check('sign-up succeeds even if the code email fails', s1.s === 201 && s1.j.emailSent === false, `status ${s1.s} ${s1.j.error || ''}`);
check('sign-up error never shows internal details', !JSON.stringify(s1.j).includes('ECONNREFUSED'));
s1 = await rq('POST', '/api/auth/register', null, { ...signup, name: 'New Person Again' });
check('unverified account can sign up again', s1.s === 201, `status ${s1.s} ${s1.j.error || ''}`);
s1 = await rq('POST', '/api/auth/register', null, { ...signup, email: 'a@example.com' });
check('verified email cannot be registered again', s1.s === 400, `status ${s1.s}`);

// 2. Resending payment proof after a rejection
const login = async (e) => (await rq('POST', '/api/auth/login', null, { email: e, password: PW })).j.token;
const adm = await login('admin@example.com');
const A = await login('a@example.com');
const Bt = await login('b@example.com');
const ship = { fullName: 'User A', email: 'a@example.com', phone: '9800000001', address: 'Street 1', city: 'K', province: 'bagmati' };
const stamp = Date.now().toString(36).toUpperCase();
const image = (color) => sharp({ create: { width: 24, height: 24, channels: 3, background: color } }).png().toBuffer();
const proofForm = (file, reference) => {
  const fd = new FormData();
  if (reference !== undefined) fd.append('paymentReference', reference);
  if (file) fd.append('paymentScreenshot', new Blob([file], { type: 'image/png' }), 'proof.png');
  return fd;
};
const placePayNow = async (file, reference) => {
  await rq('DELETE', '/api/cart', A);
  await rq('POST', '/api/cart', A, { productId: ids.p2, quantity: 2 });
  const fd = proofForm(file, reference);
  fd.append('shippingDetails', JSON.stringify(ship));
  fd.append('paymentMethod', 'pay-now');
  return rq('POST', '/api/orders', A, fd);
};
const stock = async () => (await db.collection('products').findOne({ _id: new mongoose.Types.ObjectId(ids.p2) })).stock;

const first = await image('#114477');
let r = await placePayNow(first, `GL-${stamp}-1`);
const order = r.j.data;
check('pay-now order placed', r.s === 201 && order?.paymentStatus === 'processing', `status ${r.s} ${r.j.message || ''}`);

r = await rq('POST', `/api/orders/${order._id}/payment-proof`, A, proofForm(await image('#224488'), `GL-${stamp}-2`));
check('new proof refused while the first one is still being checked', r.s === 400, `status ${r.s}`);

r = await rq('PATCH', `/api/orders/${order._id}/payment`, adm, { paymentStatus: 'failed', note: 'Screenshot is blurry' });
check('admin rejects the payment', r.s === 200 && r.j.data?.paymentStatus === 'failed', `status ${r.s}`);

r = await rq('POST', `/api/orders/${order._id}/payment-proof`, Bt, proofForm(await image('#224488'), `GL-${stamp}-2`));
check('another customer cannot send proof for this order', r.s === 404, `status ${r.s}`);
r = await rq('POST', `/api/orders/${order._id}/payment-proof`, null, proofForm(await image('#224488'), `GL-${stamp}-2`));
check('signed-out request refused', r.s === 401, `status ${r.s}`);
r = await rq('POST', `/api/orders/${order._id}/payment-proof`, A, proofForm(null, `GL-${stamp}-2`));
check('resend without a screenshot refused', r.s === 400, `status ${r.s}`);
r = await rq('POST', `/api/orders/${order._id}/payment-proof`, A, proofForm(await image('#224488'), 'x'));
check('resend with a bad transaction ID refused', r.s === 400, `status ${r.s}`);
r = await rq('POST', `/api/orders/${order._id}/payment-proof`, A, proofForm(first, `GL-${stamp}-2`));
check('resending the same rejected screenshot refused', r.s === 400, `status ${r.s} ${r.j.message || ''}`);
const fake = new FormData();
fake.append('paymentReference', `GL-${stamp}-2`);
fake.append('paymentScreenshot', new Blob([Buffer.from('<html>not an image</html>')], { type: 'image/png' }), 'proof.png');
r = await rq('POST', `/api/orders/${order._id}/payment-proof`, A, fake);
check('file that is not really an image refused', r.s === 400, `status ${r.s}`);

// Proof already used on another live order is refused
const other = await placePayNow(await image('#335599'), `GL-${stamp}-OTHER`);
r = await rq('POST', `/api/orders/${order._id}/payment-proof`, A, proofForm(await image('#4466aa'), `GL-${stamp}-OTHER`));
check('transaction ID from another order refused (409)', other.s === 201 && r.s === 409, `status ${r.s}`);

const second = await image('#5577bb');
r = await rq('POST', `/api/orders/${order._id}/payment-proof`, A, proofForm(second, `gl-${stamp}-2`));
const resent = r.j.data;
check('new proof accepted and payment back to "processing"', r.s === 200 && resent?.paymentStatus === 'processing', `status ${r.s} ${r.j.message || ''}`);
check('new transaction ID stored', resent?.paymentReference === `GL-${stamp}-2`, resent?.paymentReference);
check('history shows the rejection and the new proof', resent?.paymentHistory?.slice(-2).map(h => `${h.status}:${h.byRole}`).join(',') === 'failed:admin,processing:customer');
check('screenshot hash not sent to the browser', resent && !('paymentProofHash' in resent));
const link = (await rq('GET', `/api/orders/${order._id}`, A)).j.data?.order?.paymentScreenshot;
const shot = link ? await fetch(B + link) : null;
const shotBody = shot ? Buffer.from(await shot.arrayBuffer()) : null;
check('order shows the new screenshot', shot?.status === 200 && shotBody && (await sharp(shotBody).stats()).channels[0].mean > 70, `status ${shot?.status}`);
r = await rq('POST', `/api/orders/${order._id}/payment-proof`, A, proofForm(await image('#6688cc'), `GL-${stamp}-3`));
check('cannot resend again while the new proof is being checked', r.s === 400, `status ${r.s}`);

// 3. Auto-cancel of rejected payments that are not resubmitted
// (the test server runs the job every second; autoCancelAfterDays is 3)
const stale = await placePayNow(await image('#7799dd'), `GL-${stamp}-STALE`);
const fresh = await placePayNow(await image('#88aaee'), `GL-${stamp}-FRESH`);
const waiting = await placePayNow(await image('#99bbff'), `GL-${stamp}-WAIT`);
const afterOrders = await stock();
await rq('PATCH', `/api/orders/${stale.j.data._id}/payment`, adm, { paymentStatus: 'failed', note: 'No such transaction' });
await rq('PATCH', `/api/orders/${fresh.j.data._id}/payment`, adm, { paymentStatus: 'failed', note: 'No such transaction' });
const old = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000);
const oid = (x) => new mongoose.Types.ObjectId(x);
await db.collection('orders').updateOne({ _id: oid(stale.j.data._id) }, { $set: { 'paymentHistory.$[e].at': old } }, { arrayFilters: [{ 'e.status': 'failed' }] });
// An order still waiting to be checked is never auto-cancelled, however old
await db.collection('orders').updateOne({ _id: oid(waiting.j.data._id) }, { $set: { createdAt: old, updatedAt: old, 'paymentHistory.$[].at': old } });
await sleep(3500);
const get = async (id) => (await rq('GET', `/api/orders/${id}`, A)).j.data?.order;
const staleNow = await get(stale.j.data._id);
const freshNow = await get(fresh.j.data._id);
const waitingNow = await get(waiting.j.data._id);
check('rejected payment older than 3 days: order cancelled', staleNow?.orderStatus === 'cancelled' && staleNow?.cancelledBy === 'system', `${staleNow?.orderStatus}/${staleNow?.cancelledBy}`);
check('cancellation recorded in the payment history', staleNow?.paymentHistory?.at(-1)?.byRole === 'system');
check('stock returned for the cancelled order', (await stock()) === afterOrders + 2, `${afterOrders} -> ${await stock()}`);
check('recently rejected payment not cancelled', freshNow?.orderStatus === 'pending', freshNow?.orderStatus);
check('payment waiting to be checked never auto-cancelled', waitingNow?.orderStatus === 'pending' && waitingNow?.paymentStatus === 'processing', `${waitingNow?.orderStatus}/${waitingNow?.paymentStatus}`);
r = await rq('POST', `/api/orders/${stale.j.data._id}/payment-proof`, A, proofForm(await image('#aaccee'), `GL-${stamp}-LATE`));
check('cannot resend proof for a cancelled order', r.s === 400, `status ${r.s}`);

// Profile: address fields can be cleared, the name can't be blanked
await rq('PUT', '/api/auth/profile', A, { address: 'Somewhere 1', city: 'Pokhara' });
r = await rq('PUT', '/api/auth/profile', A, { name: '', address: '', city: 'Pokhara' });
check('profile address can be cleared; empty name ignored', r.s === 200 && r.j.data?.address === '' && r.j.data?.city === 'Pokhara' && !!r.j.data?.name, JSON.stringify({ a: r.j.data?.address, n: r.j.data?.name }));

// Admin category list shows how many products each category has
const cats = (await rq('GET', '/api/categories/admin/list?format=flat', adm)).j.data || [];
const seeded = cats.find(c => c._id === ids.cat);
check('admin category list includes product counts', seeded && seeded.productsCount >= 2, `count ${seeded?.productsCount}`);

// 4. Payment emails (built in-process with email sending stubbed)
const emailService = require(backendDir + '/src/services/email.service.js');
const sent = [];
emailService.sendEmail = async (msg) => { sent.push(msg); };
const { sendPaymentStatusEmail, sendPaymentExpiredEmail, sendPaymentResubmittedToAdmins } = require(backendDir + '/src/services/paymentEmails.js');
const sample = { _id: '64b000000000000000000001', orderNumber: 'MB-TEST-1', total: 1200, paymentReference: 'FP1', shippingDetails: { email: 'cust@example.com' } };
await sendPaymentStatusEmail(sample, 'paid', '');
await sendPaymentStatusEmail(sample, 'failed', '<script>alert(1)</script> wrong amount');
await sendPaymentStatusEmail(sample, 'processing', '');
await sendPaymentExpiredEmail(sample);
await sendPaymentResubmittedToAdmins(sample, ['boss@example.com']);
check('confirmed, rejected, cancelled and admin emails sent; none for "processing"', sent.length === 4, `${sent.length} sent`);
check('emails go to the customer', sent.slice(0, 3).every(m => m.to === 'cust@example.com') && sent[3].to === 'boss@example.com');
check('rejection email includes the reason, escaped', sent[1]?.html.includes('wrong amount') && !sent[1].html.includes('<script>'));
check('rejection email links to the order', sent[1]?.html.includes('/account/orders/64b000000000000000000001'));

// 5. Order emails escape text typed by customers and show the province name
// (the email service makes its own Brevo client when loaded, so load a fresh
// copy with that client stubbed)
const axios = require('axios');
const posted = [];
const realCreate = axios.create;
axios.create = () => ({ post: async (url, data) => { posted.push(data); return { data: {} }; } });
const emailPath = require.resolve(backendDir + '/src/services/email.service.js');
delete require.cache[emailPath];
const orderEmails = require(emailPath);
axios.create = realCreate;
const evil = {
  _id: '64b000000000000000000002', orderNumber: 'MB-TEST-2', subtotal: 500, shipping: 100, total: 600, paymentMethod: 'pay-later', createdAt: new Date(),
  shippingDetails: { fullName: '<a href="https://evil.example">Click</a>', email: 'c@example.com', phone: '9800000000', address: '<img src=x onerror=alert(1)>', city: 'K', province: 'bagmati', orderNote: '<b>note</b>' },
  items: [{ product: { name: '<i>Gauze</i>', images: [], vendor: { _id: 'v1', email: 'v@example.com', name: 'V' } }, price: 500, quantity: 1, attributes: { '<k>': '<v>' } }]
};
await orderEmails.sendOrderNotificationToAdmins(evil, ['boss@example.com']);
await orderEmails.sendOrderConfirmationToCustomer(evil, 'c@example.com');
await orderEmails.sendOrderNotificationToVendors(evil, evil.items);
const htmls = posted.map(p => p.htmlContent || '');
check('three order emails built', htmls.length === 3, `${htmls.length}`);
check('customer text escaped in order emails', htmls.every(h => !h.includes('<a href="https://evil') && !h.includes('<img src=x') && !h.includes('<b>note</b>') && !h.includes('<i>Gauze</i>')));
check('order emails show the province name', htmls.every(h => h.includes('Bagmati Pradesh')));

await mongoose.disconnect();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
