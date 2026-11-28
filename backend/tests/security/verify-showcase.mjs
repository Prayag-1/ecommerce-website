// Stories and short videos
import fs from 'fs';
const ids = JSON.parse(fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').pop());
const B = process.env.TEST_API_URL || 'http://127.0.0.1:5055', PW = 'AuditPass123!';
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const rq = async (m, p, tok, body) => {
  const h = {}; if (tok) h.Authorization = 'Bearer ' + tok; if (body) h['Content-Type'] = 'application/json';
  const r = await fetch(B + p, { method: m, headers: h, body: body ? JSON.stringify(body) : undefined });
  return { s: r.status, j: await r.json().catch(() => ({})) };
};
const login = async (e) => (await rq('POST', '/api/auth/login', null, { email: e, password: PW })).j.token;
const adm = await login('admin@example.com');
const A = await login('a@example.com');

let r = await rq('POST', '/api/showcase', A, { kind: 'story', title: 'x', mediaType: 'image', mediaUrl: '/uploads/x.png' });
check('customers cannot add stories', r.s === 403, `status ${r.s}`);

r = await rq('POST', '/api/showcase', adm, { kind: 'story', title: 'Bad link', mediaType: 'image', mediaUrl: 'javascript:alert(1)' });
check('unsafe media links refused', r.s === 400, `status ${r.s}`);
r = await rq('POST', '/api/showcase', adm, { kind: 'video', title: 'Not a video', mediaType: 'image', mediaUrl: '/uploads/x.png' });
check('video feed refuses images', r.s === 400, `status ${r.s}`);

const s1 = (await rq('POST', '/api/showcase', adm, { kind: 'story', title: 'New gloves', mediaType: 'image', mediaUrl: '/uploads/gloves.png', product: ids.p2, order: 2 })).j.data;
const s2 = (await rq('POST', '/api/showcase', adm, { kind: 'story', title: 'First story', mediaType: 'image', mediaUrl: '/uploads/first.png', order: 1 })).j.data;
const hidden = (await rq('POST', '/api/showcase', adm, { kind: 'story', title: 'Paused', mediaType: 'image', mediaUrl: '/uploads/p.png', isActive: false })).j.data;
const expired = (await rq('POST', '/api/showcase', adm, { kind: 'story', title: 'Expired', mediaType: 'image', mediaUrl: '/uploads/e.png', expiresAt: new Date(Date.now() - 3600e3).toISOString() })).j.data;
const v1 = (await rq('POST', '/api/showcase', adm, { kind: 'video', title: 'How to use', mediaType: 'video', mediaUrl: '/uploads/demo.mp4', product: ids.p1 })).j.data;
check('admin can add stories and videos', !!(s1?._id && s2?._id && hidden?._id && expired?._id && v1?._id));

r = await rq('GET', '/api/showcase?kind=story');
const titles = (r.j.data || []).map(i => i.title);
check('storefront shows active stories in order', r.s === 200 && titles.join('|') === 'First story|New gloves', titles.join('|'));
check('paused and expired stories are hidden', !titles.includes('Paused') && !titles.includes('Expired'));
const gloves = (r.j.data || []).find(i => i.title === 'New gloves');
check('linked product is included with its link', !!(gloves?.product?.slug && gloves.product.name), JSON.stringify(gloves?.product));
r = await rq('GET', '/api/showcase?kind=video');
check('video feed lists videos only', (r.j.data || []).length === 1 && r.j.data[0].title === 'How to use');

r = await rq('PUT', `/api/showcase/${s1._id}`, adm, { isActive: false });
r = await rq('GET', '/api/showcase?kind=story');
check('pausing a story hides it', !(r.j.data || []).some(i => i.title === 'New gloves'));
r = await rq('GET', '/api/showcase/admin', adm);
check('admin list shows everything', (r.j.data || []).length >= 5);
r = await rq('DELETE', `/api/showcase/${s2._id}`, adm);
check('admin can delete', r.s === 200 && !((await rq('GET', '/api/showcase?kind=story')).j.data || []).some(i => i.title === 'First story'));
r = await rq('DELETE', `/api/showcase/${v1._id}`, A);
check('customers cannot delete', r.s === 403, `status ${r.s}`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail > 0 ? 1 : 0;
