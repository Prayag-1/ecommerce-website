// Admin dashboard figures must match the real orders (no made-up numbers)
const B = process.env.TEST_API_URL || 'http://127.0.0.1:5055', PW = 'AuditPass123!';
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const rq = async (p, tok) => { const r = await fetch(B + p, { headers: tok ? { Authorization: 'Bearer ' + tok } : {} }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const login = async (e) => (await (await fetch(B + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: PW }) })).json()).token;
const round = (n) => Math.round(n * 100) / 100;

const adm = await login('admin@example.com');
const A = await login('a@example.com');

let r = await rq('/api/orders/admin/stats', A);
check('customers cannot see dashboard figures', r.s === 403, `status ${r.s}`);

r = await rq('/api/orders/admin/stats', adm);
const d = r.j.data || {};
check('admin gets dashboard figures', r.s === 200 && !!d.totals, `status ${r.s}`);

const all = (await rq('/api/orders/admin/all?limit=1000', adm)).j.data?.orders || [];
const live = all.filter(o => o.orderStatus !== 'cancelled');
const sales = round(live.reduce((s, o) => s + o.total, 0));
const paid = round(live.filter(o => o.paymentStatus === 'paid').reduce((s, o) => s + o.total, 0));
check('sales total matches the orders (cancelled excluded)', round(d.totals?.sales) === sales, `${d.totals?.sales} vs ${sales}`);
check('payments received matches orders marked paid', round(d.totals?.paymentsReceived) === paid, `${d.totals?.paymentsReceived} vs ${paid}`);
check('order count matches', d.totals?.orders === live.length, `${d.totals?.orders} vs ${live.length}`);
const awaiting = live.filter(o => o.paymentMethod === 'pay-now' && o.paymentStatus === 'processing').length;
check('awaiting-verification count matches', d.awaitingVerification === awaiting, `${d.awaitingVerification} vs ${awaiting}`);
check('six months of history, current month last', d.monthly?.length === 6 && d.monthly[5].orders === live.length, JSON.stringify(d.monthly?.map(m => `${m.label}:${m.orders}`)));
const statusTotal = (d.ordersByStatus || []).reduce((s, x) => s + x.count, 0);
check('orders by status covers every order', statusTotal === all.length, `${statusTotal} vs ${all.length}`);
check('top products and recent orders present', (d.topProducts || []).length > 0 && (d.recentOrders || []).length === Math.min(5, all.length));

console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail > 0 ? 1 : 0;
