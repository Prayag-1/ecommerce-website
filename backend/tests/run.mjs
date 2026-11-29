// npm test: starts the backend against a throwaway MongoDB database, seeds it,
// and runs the security/correctness checks in tests/security.
//
//   TEST_MONGODB_URI=mongodb://127.0.0.1:27017/nooko_test npm test
//
// The seed DROPS the database it is given, so the database name must contain
// "test". Outgoing email is blocked (requests go to a dead proxy).
//
// TEST_STORAGE=s3 runs the same checks with STORAGE_DRIVER=s3 against an
// in-memory fake S3 server (tests/fake-s3.mjs); the default is local disk.
import { spawn } from 'child_process';
import { startFakeS3 } from './fake-s3.mjs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mongoUri = process.env.TEST_MONGODB_URI;
const port = process.env.TEST_PORT || '5055';
const apiUrl = `http://127.0.0.1:${port}`;

if (!mongoUri) {
  console.error('Set TEST_MONGODB_URI to a throwaway database, e.g. mongodb://127.0.0.1:27017/nooko_test');
  process.exit(2);
}
const dbName = new URL(mongoUri).pathname.replace(/^\//, '');
if (!/test/i.test(dbName)) {
  console.error(`Refusing to run: the tests wipe the database, and "${dbName || '(none)'}" does not contain "test".`);
  process.exit(2);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sm-test-'));
const uploadsDir = path.join(backendDir, 'public', 'uploads');
const listFiles = (dir, base = dir) => !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? listFiles(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name))]);
const uploadsBefore = new Set(listFiles(uploadsDir));
const dirsBefore = new Set(fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir) : []);

const storageMode = (process.env.TEST_STORAGE || 'local').toLowerCase();
const fakeS3 = storageMode === 's3' ? await startFakeS3() : null;

// The tests use their own copy of store.config.json with online (QR)
// payment switched on and sample contact details, so they don't depend on
// how a particular store is configured
const storeConfig = JSON.parse(fs.readFileSync(path.join(backendDir, '..', 'store.config.json'), 'utf8'));
storeConfig.payments = { ...storeConfig.payments, payNow: { ...(storeConfig.payments?.payNow || {}), enabled: true, qrImage: 'test-qr.png', autoCancelAfterDays: 3 } };
storeConfig.contact = { ...storeConfig.contact, email: 'hello@example.com', phone: '+977 9800000000' };
storeConfig.url = 'https://shop.example.com';
const testStoreConfig = path.join(tmp, 'store.config.json');
fs.writeFileSync(testStoreConfig, JSON.stringify(storeConfig, null, 2));

const env = {
  ...process.env,
  STORE_CONFIG: testStoreConfig,
  NODE_ENV: 'production',
  PORT: port,
  MONGODB_URI: mongoUri,
  TEST_MONGODB_URI: mongoUri,
  TEST_API_URL: apiUrl,
  JWT_SECRET: 'test-secret-not-for-production',
  CORS_ORIGINS: 'http://localhost:5173',
  AUTH_RATE_LIMIT: '60',
  PAYMENT_AUTOCANCEL_INTERVAL_MS: '1000',
  SETUP_TOKEN: 'TEST-SETUP-CODE',
  PAYMENT_UPLOAD_DIR: path.join(tmp, 'payments'),
  BREVO_API_KEY: 'test',
  HTTPS_PROXY: 'http://127.0.0.1:9',
  HTTP_PROXY: 'http://127.0.0.1:9',
  NO_PROXY: '127.0.0.1,localhost',
  STORAGE_DRIVER: storageMode,
  ...(fakeS3 ? {
    S3_BUCKET: 'test-bucket',
    S3_REGION: 'us-east-1',
    S3_ENDPOINT: `http://127.0.0.1:${fakeS3.port}`,
    S3_FORCE_PATH_STYLE: 'true',
    S3_ACCESS_KEY_ID: 'test',
    S3_SECRET_ACCESS_KEY: 'test',
    S3_PUBLIC_URL: `http://127.0.0.1:${fakeS3.port}/test-bucket`,
    TEST_FAKE_S3_URL: `http://127.0.0.1:${fakeS3.port}`
  } : {})
};
console.log(`Storage driver under test: ${storageMode}`);

const run = (args, opts = {}) => new Promise((resolve) => {
  const child = spawn(process.execPath, args, { cwd: backendDir, env, stdio: opts.stdout ? ['ignore', 'pipe', 'inherit'] : 'inherit' });
  let out = '';
  if (opts.stdout) child.stdout.on('data', d => { out += d; });
  child.on('exit', code => resolve({ code, out }));
});

const seed = async (name) => {
  const { code, out } = await run(['tests/security/seed.cjs', backendDir], { stdout: true });
  if (code !== 0) throw new Error('Seeding failed');
  const file = path.join(tmp, name);
  fs.writeFileSync(file, out);
  return file;
};

const waitForServer = async (server) => {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error('Backend exited during start-up');
    try {
      const r = await fetch(`${apiUrl}/api/categories`);
      if (r.status < 500) return;
    } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('Backend did not start within 30 s');
};

let server;
let failed = false;
try {
  const seedA = await seed('seed-a.out');
  server = spawn(process.execPath, ['src/index.js'], { cwd: backendDir, env, stdio: ['ignore', 'ignore', 'inherit'] });
  await waitForServer(server);

  console.log('\n=== Correctness checks (phase 2) ===');
  failed = (await run(['tests/security/verify-phase2.mjs', seedA, backendDir])).code !== 0 || failed;

  console.log('\n=== File storage checks ===');
  failed = (await run(['tests/security/verify-storage.mjs', seedA, backendDir])).code !== 0 || failed;

  console.log('\n=== QR payment checks ===');
  failed = (await run(['tests/security/verify-payments.mjs', seedA, backendDir])).code !== 0 || failed;

  // (before the setup checks, which take admin rights away from the seeded admin)
  console.log('\n=== Go-live fixes: password reset, resent payment proof, auto-cancel ===');
  failed = (await run(['tests/security/verify-golive.mjs', seedA, backendDir])).code !== 0 || failed;

  console.log('\n=== Dashboard checks ===');
  failed = (await run(['tests/security/verify-dashboard.mjs', seedA, backendDir])).code !== 0 || failed;

  console.log('\n=== Search engine checks ===');
  failed = (await run(['tests/security/verify-seo.mjs', seedA, backendDir])).code !== 0 || failed;

  console.log('\n=== Stories and videos checks ===');
  failed = (await run(['tests/security/verify-showcase.mjs', seedA, backendDir])).code !== 0 || failed;

  console.log('\n=== First-run setup checks ===');
  failed = (await run(['tests/security/verify-setup.mjs', seedA, backendDir])).code !== 0 || failed;

  const seedB = await seed('seed-b.out');
  console.log('\n=== Security checks (phase 1) ===');
  failed = (await run(['tests/security/verify.mjs', seedB, backendDir])).code !== 0 || failed;
} catch (err) {
  console.error(err.message);
  failed = true;
} finally {
  if (server && server.exitCode === null) server.kill();
  // Remove files the tests uploaded into public/uploads (and folders they created)
  for (const f of listFiles(uploadsDir)) {
    if (!uploadsBefore.has(f)) fs.rmSync(path.join(uploadsDir, f), { force: true });
  }
  if (fs.existsSync(uploadsDir)) {
    for (const d of fs.readdirSync(uploadsDir)) {
      const p = path.join(uploadsDir, d);
      if (!dirsBefore.has(d) && fs.statSync(p).isDirectory() && listFiles(p).length === 0) fs.rmSync(p, { recursive: true, force: true });
    }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  if (fakeS3) await fakeS3.close();
}

console.log(failed ? '\nTESTS FAILED' : '\nALL TESTS PASSED');
process.exit(failed ? 1 : 0);
