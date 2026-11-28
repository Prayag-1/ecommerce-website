// npm test: starts the backend against a throwaway MongoDB database, seeds it,
// and runs the security/correctness checks in tests/security.
//
//   TEST_MONGODB_URI=mongodb://127.0.0.1:27017/surgicalmart_test npm test
//
// The seed DROPS the database it is given, so the database name must contain
// "test". Outgoing email is blocked (requests go to a dead proxy).
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mongoUri = process.env.TEST_MONGODB_URI;
const port = process.env.TEST_PORT || '5055';
const apiUrl = `http://127.0.0.1:${port}`;

if (!mongoUri) {
  console.error('Set TEST_MONGODB_URI to a throwaway database, e.g. mongodb://127.0.0.1:27017/surgicalmart_test');
  process.exit(2);
}
const dbName = new URL(mongoUri).pathname.replace(/^\//, '');
if (!/test/i.test(dbName)) {
  console.error(`Refusing to run: the tests wipe the database, and "${dbName || '(none)'}" does not contain "test".`);
  process.exit(2);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sm-test-'));
const uploadsDir = path.join(backendDir, 'public', 'uploads');
const uploadsBefore = new Set(fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir) : []);

const env = {
  ...process.env,
  NODE_ENV: 'production',
  PORT: port,
  MONGODB_URI: mongoUri,
  TEST_MONGODB_URI: mongoUri,
  TEST_API_URL: apiUrl,
  JWT_SECRET: 'test-secret-not-for-production',
  CORS_ORIGINS: 'http://localhost:5173',
  AUTH_RATE_LIMIT: '25',
  PAYMENT_UPLOAD_DIR: path.join(tmp, 'payments'),
  BREVO_API_KEY: 'test',
  HTTPS_PROXY: 'http://127.0.0.1:9',
  HTTP_PROXY: 'http://127.0.0.1:9',
  NO_PROXY: '127.0.0.1,localhost'
};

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

  const seedB = await seed('seed-b.out');
  console.log('\n=== Security checks (phase 1) ===');
  failed = (await run(['tests/security/verify.mjs', seedB, backendDir])).code !== 0 || failed;
} catch (err) {
  console.error(err.message);
  failed = true;
} finally {
  if (server && server.exitCode === null) server.kill();
  // Remove files the tests uploaded into public/uploads
  if (fs.existsSync(uploadsDir)) {
    for (const f of fs.readdirSync(uploadsDir)) {
      if (!uploadsBefore.has(f)) fs.rmSync(path.join(uploadsDir, f), { recursive: true, force: true });
    }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(failed ? '\nTESTS FAILED' : '\nALL TESTS PASSED');
process.exit(failed ? 1 : 0);
