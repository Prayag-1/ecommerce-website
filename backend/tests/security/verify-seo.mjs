// robots.txt and sitemap.xml
import fs from 'fs';
const ids = JSON.parse(fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').pop());
const B = process.env.TEST_API_URL || 'http://127.0.0.1:5055', PW = 'AuditPass123!';
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const get = async (p) => { const r = await fetch(B + p); return { s: r.status, type: r.headers.get('content-type') || '', t: await r.text() }; };
const adm = (await (await fetch(B + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@example.com', password: PW }) })).json()).token;
const saveSeo = (data) => fetch(B + '/api/admin/settings/seo', { method: 'POST', headers: { Authorization: 'Bearer ' + adm, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });

let r = await get('/robots.txt');
check('robots.txt served as text', r.s === 200 && r.type.includes('text/plain'), `${r.s} ${r.type}`);
check('robots.txt keeps private pages out of search', ['/admin', '/account', '/checkout', '/api/'].every(p => r.t.includes(`Disallow: ${p}`)));
check('robots.txt points to the sitemap', /^Sitemap: \S+\/sitemap\.xml$/m.test(r.t), r.t.match(/^Sitemap:.*$/m)?.[0]);

r = await get('/sitemap.xml');
check('sitemap.xml served as XML', r.s === 200 && r.type.includes('xml') && r.t.startsWith('<?xml'), `${r.s} ${r.type}`);
check('sitemap lists active, approved products', r.t.includes(`/product/${ids.p1slug}</loc>`));
check('sitemap lists categories and brands', r.t.includes('/category/') && r.t.includes('/brands/'));
const firstSegments = [...r.t.matchAll(/<loc>https?:\/\/[^/]+\/([^/<]*)/g)].map(m => m[1]);
check('sitemap has no admin or private pages', !firstSegments.some(seg => ['admin', 'account', 'checkout', 'cart', 'vendor', 'setup'].includes(seg)), [...new Set(firstSegments)].join(','));
r = await get('/api/seo/sitemap.xml');
check('also available under /api/seo/', r.s === 200 && r.t.startsWith('<?xml'));

// Admin settings are respected
await saveSeo({ robotsTxt: 'User-agent: *\nDisallow: /private', sitemapEnabled: false });
r = await get('/robots.txt');
check('custom robots.txt from Admin > SEO is used', r.t.includes('Disallow: /private') && !r.t.includes('Sitemap:'));
r = await get('/sitemap.xml');
check('sitemap can be turned off', r.s === 404, `status ${r.s}`);
await saveSeo({ robotsTxt: 'User-agent: *\nAllow: /', sitemapEnabled: true });
r = await get('/sitemap.xml');
check('sitemap back on', r.s === 200);

console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail > 0 ? 1 : 0;
