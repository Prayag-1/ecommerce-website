// File-storage checks (run for both STORAGE_DRIVER=local and =s3):
// media upload + delete, flash-deal images, fake-image rejection.
import { createRequire } from 'module';
// argv[2] is the seed output (same calling convention as the other checks); not needed here
const require = createRequire(process.argv[3] + '/package.json');
const sharp = require('sharp');
const B = process.env.TEST_API_URL || 'http://127.0.0.1:5055', PW = 'AuditPass123!';
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const abs = (u) => (String(u).startsWith('http') ? u : B + u);
async function rq(m, p, tok, body) {
  const h = {}; if (tok) h.Authorization = 'Bearer ' + tok; let b = body;
  if (body && !(body instanceof FormData)) { h['Content-Type'] = 'application/json'; b = JSON.stringify(body); }
  const r = await fetch(B + p, { method: m, headers: h, body: b }); const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t }
  return { s: r.status, j };
}
const adm = (await rq('POST', '/api/auth/login', null, { email: 'admin@example.com', password: PW })).j.token;
const driver = process.env.STORAGE_DRIVER || 'local';
console.log(`(storage driver: ${driver})`);
const png = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#3366cc' } }).png().toBuffer();

// Media: upload with resize, file reachable, delete removes it
const fd = new FormData(); fd.append('files', new Blob([png], { type: 'image/png' }), 'banner.png'); fd.append('resize', 'product');
let r = await rq('POST', '/api/media/upload', adm, fd);
const media = r.j.data?.[0];
const got = media ? await fetch(abs(media.url)) : null;
const meta = got?.status === 200 ? await sharp(Buffer.from(await got.arrayBuffer())).metadata() : null;
check('media upload is stored and reachable', r.s === 201 && got?.status === 200, `${r.s} ${media?.url}`);
check('resize preset applied before storing (800x800)', meta?.width === 800 && meta?.height === 800, meta ? `${meta.width}x${meta.height}` : 'n/a');
check('media record keeps its storage key', !!media?.storageKey, media?.storageKey);
r = await rq('DELETE', `/api/media/${media?._id}`, adm);
const after = media ? await fetch(abs(media.url)) : null;
check('deleting media removes the stored file', r.s === 200 && after?.status === 404, `delete ${r.s}, file now ${after?.status}`);

// Flash deal with an uploaded image
const deal = new FormData();
for (const [k, v] of Object.entries({ productName: 'Storage Deal', brand: 'B', discountPercentage: '50', originalPrice: '1000', flashPrice: '500', startDate: new Date().toISOString(), endDate: new Date(Date.now() + 864e5).toISOString(), stock: '5' })) deal.append(k, v);
deal.append('productImage', new Blob([png], { type: 'image/png' }), 'deal.png');
r = await rq('POST', '/api/flash-deals', adm, deal);
const dealImg = r.j.data?.productImage;
const dealGot = dealImg ? await fetch(abs(dealImg)) : null;
check('flash-deal image stored and reachable', (r.s === 201 || r.s === 200) && dealGot?.status === 200, `${r.s} ${dealImg || r.j.error || ''}`);
check('flash-deal price check compares numbers (500 < 1000 accepted)', r.s === 201 || r.s === 200, `status ${r.s}`);

const fake = new FormData();
for (const [k, v] of Object.entries({ productName: 'Fake Img', brand: 'B', discountPercentage: '50', originalPrice: '1000', flashPrice: '500', startDate: new Date().toISOString(), endDate: new Date(Date.now() + 864e5).toISOString() })) fake.append(k, v);
fake.append('productImage', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'evil.png');
r = await rq('POST', '/api/flash-deals', adm, fake);
check('flash-deal upload rejects HTML disguised as an image', r.s === 400, `status ${r.s} ${r.j.error || ''}`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail > 0 ? 1 : 0;
