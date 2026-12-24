// Vite plugin, development only: makes sure the API is running whenever the
// storefront dev server is.
//
// - If nothing answers on the API port, it starts the backend (nodemon, so
//   backend edits still restart it) and prints its output tagged [api].
// - Requests to the API wait while it is starting or restarting, instead of
//   failing with ECONNREFUSED. Only if it stays down does the browser get a 503.
// - Stopping Vite (Ctrl+C, q) stops the API it started, child processes included.
//
// Set API_AUTOSTART=0, or point API_PROXY_TARGET at another machine, to turn
// the autostart off and run the API yourself.
import { spawn, spawnSync } from 'child_process';
import { existsSync } from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backend = path.join(root, 'backend');
const nodemonBin = path.join(backend, 'node_modules', 'nodemon', 'bin', 'nodemon.js');

const WAIT_FOR_API_MS = 30000;
const tag = '\x1b[36m[api]\x1b[0m ';
const API_PATHS = /^\/(api|uploads)(\/|\?|$)|^\/(robots\.txt|sitemap\.xml)(\?|$)/;

const isListening = (port, host) => new Promise((resolve) => {
  const socket = net.connect({ port, host });
  const done = (up) => { socket.destroy(); resolve(up); };
  socket.setTimeout(1000, () => done(false));
  socket.once('connect', () => done(true));
  socket.once('error', () => done(false));
});

const pipe = (stream, out) => {
  let buf = '';
  stream.on('data', (d) => {
    buf += d;
    const lines = buf.split(/\r?\n/);
    buf = lines.pop();
    for (const line of lines) out.write(tag + line + '\n');
  });
};

// One supervisor per Vite process. Vite re-imports this file when its config
// changes; keeping the state on globalThis means the API keeps running
// across that and is never started twice.
const createSupervisor = (port) => {
  let child = null;
  let stopping = false;
  // Checked on every API request, not cached: a local connect takes about a
  // millisecond, and a cached answer lets requests through mid-restart
  const apiUp = async () =>
    (await isListening(port, '127.0.0.1')) || (await isListening(port, '::1'));

  const start = () => {
    if (!existsSync(nodemonBin)) {
      console.warn(`${tag}Backend packages are not installed. Run "npm install" in backend/, then restart.`);
      return;
    }
    child = spawn(process.execPath, [nodemonBin, 'src/index.js'], {
      cwd: backend,
      env: { ...process.env, FORCE_COLOR: '1' },
    });
    pipe(child.stdout, process.stdout);
    pipe(child.stderr, process.stderr);
    child.on('exit', (code) => {
      child = null;
      if (stopping) return;
      // nodemon itself rarely exits (after a crash it waits for a fix), so
      // bring it back if it does
      console.warn(`${tag}stopped${code ? ` (exit code ${code})` : ''}; starting it again in 2 seconds...`);
      setTimeout(ensureRunning, 2000);
    });
  };

  let checking = null;
  const ensureRunning = () => {
    if (child || stopping || checking) return checking;
    checking = apiUp().then((up) => {
      // Something already serves the API (another terminal, npm start): use it
      if (!up) start();
    }).finally(() => { checking = null; });
    return checking;
  };

  // Ends nodemon and the API under it. On Windows a plain kill leaves the API
  // running and holding the port, so kill the whole process tree.
  const stop = () => {
    stopping = true;
    if (!child || child.exitCode !== null) return;
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  };

  process.once('exit', stop);
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.once(sig, () => { stop(); process.exit(0); });
  }

  // Resolves once the API accepts connections, or after the wait
  const waitForApi = async (ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await apiUp()) return true;
      await new Promise((r) => setTimeout(r, 300));
    }
    return false;
  };

  return { apiUp, ensureRunning, waitForApi };
};

export default function apiDevServer(target) {
  const url = new URL(target);
  const port = Number(url.port) || 80;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const autostart = local && process.env.API_AUTOSTART !== '0';

  return {
    name: 'api-dev-server',
    apply: 'serve',
    configureServer(server) {
      if (!local) return;
      const key = `__nookoApi_${port}`;
      const api = globalThis[key] || (globalThis[key] = createSupervisor(port));
      if (autostart) api.ensureRunning();

      // Hold API requests until the API is listening (first start, nodemon
      // restart) instead of letting the proxy fail them straight away
      server.middlewares.use(async (req, res, next) => {
        if (!API_PATHS.test(req.url || '')) return next();
        if (!(await api.apiUp())) {
          if (autostart) api.ensureRunning();
          await api.waitForApi(WAIT_FOR_API_MS);
        }
        next();
      });
    },
  };
}
