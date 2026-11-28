// First-run setup and fresh-install defaults.
// Needs SETUP_TOKEN set on the server (the test runner sets it) and direct
// database access to simulate a store with no admin.
import { createRequire } from 'module';
const require = createRequire(process.argv[3] + '/package.json');
const mongoose = require('mongoose');
const B = process.env.TEST_API_URL || 'http://127.0.0.1:5055';
const CODE = process.env.SETUP_TOKEN;
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const rq = async (m, p, body) => {
  const r = await fetch(B + p, { method: m, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  return { s: r.status, j: await r.json().catch(() => ({})) };
};

// Fresh-install defaults: public settings answer even when nothing is saved
await mongoose.connect(process.env.TEST_MONGODB_URI);
const db = mongoose.connection.db;
await db.collection('settings').deleteMany({ key: { $in: ['homepage', 'contact', 'social'] } });
let r = await rq('GET', '/api/settings/homepage');
check('homepage settings work before an admin saves them', r.s === 200 && Array.isArray(r.j.heroSlides) && !!r.j.settings, `status ${r.s}`);
r = await rq('GET', '/api/settings/contact');
check('contact settings default to store.config.json', r.s === 200 && typeof r.j.data?.email === 'string' && r.j.data.email.length > 0, `status ${r.s} ${r.j.data?.email || ''}`);
r = await rq('GET', '/api/settings/social');
check('social settings default to none', r.s === 200 && r.j.data && Object.keys(r.j.data).length === 0, `status ${r.s}`);

// With an admin present, setup is closed
r = await rq('GET', '/api/setup/status');
check('setup not offered when an admin exists', r.s === 200 && r.j.needsSetup === false);
r = await rq('POST', '/api/setup/admin', { setupCode: CODE, name: 'X', email: 'x@example.com', password: 'abcdefgh1' });
check('setup refused when an admin exists, even with the code', r.s === 403, `status ${r.s}`);

// Simulate a new store: no admin
await db.collection('users').updateMany({ role: 'admin' }, { $set: { role: 'user' } });
r = await rq('GET', '/api/setup/status');
check('new store reports that setup is needed', r.j.needsSetup === true);
r = await rq('POST', '/api/setup/admin', { setupCode: 'WRONG-CODE', name: 'Owner', email: 'owner@example.com', password: 'abcdefgh1' });
check('wrong setup code refused', r.s === 401, `status ${r.s}`);
r = await rq('POST', '/api/setup/admin', { setupCode: CODE, name: 'Owner', email: 'owner@example.com', password: 'short' });
check('short password refused', r.s === 400, `status ${r.s}`);
r = await rq('POST', '/api/setup/admin', { setupCode: CODE, name: 'Owner', email: 'owner@example.com', password: 'abcdefgh1' });
check('first admin created with the right code', r.s === 201 && r.j.user?.role === 'admin' && !!r.j.token, `status ${r.s} ${r.j.error || ''}`);
const me = await fetch(B + '/api/auth/me', { headers: { Authorization: 'Bearer ' + r.j.token } }).then(x => x.json());
check('new admin can use the admin account straight away', me.data?.role === 'admin');
r = await rq('POST', '/api/setup/admin', { setupCode: CODE, name: 'Intruder', email: 'intruder@example.com', password: 'abcdefgh1' });
check('setup closes after the first admin', r.s === 403, `status ${r.s}`);
r = await rq('GET', '/api/setup/status');
check('status now says setup is done', r.j.needsSetup === false);

await mongoose.disconnect();
console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail > 0 ? 1 : 0;
