// Starts the API (backend, port 5000) and the storefront (Vite, port 5173)
// together:  npm run dev:all
// If something is already serving the API on port 5000, only Vite starts.
// Ctrl+C stops both.
import { spawn } from 'child_process';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backend = path.join(root, 'backend');
const API_PORT = 5000;

const portInUse = (port) => new Promise((resolve) => {
  const socket = net.connect({ port, host: '127.0.0.1' });
  socket.once('connect', () => { socket.destroy(); resolve(true); });
  socket.once('error', () => resolve(false));
});

const children = [];
const run = (name, color, args, cwd) => {
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, FORCE_COLOR: '1' } });
  const tag = `\x1b[${color}m[${name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buf = '';
    stream.on('data', (d) => {
      buf += d;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (const line of lines) out.write(tag + line + '\n');
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => {
    console.log(`${tag}stopped${code ? ` (exit code ${code})` : ''}`);
    if (name === 'api' && code) {
      console.log(`${tag}The API stopped, so the site can't load data. Check the messages above.`);
    }
  });
  children.push(child);
  return child;
};

const stopAll = () => {
  for (const c of children) if (c.exitCode === null) c.kill();
  process.exit(0);
};
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

if (await portInUse(API_PORT)) {
  console.log(`Port ${API_PORT} is already in use; assuming the API is running there.`);
} else {
  run('api', '36', [path.join(backend, 'node_modules', 'nodemon', 'bin', 'nodemon.js'), 'src/index.js'], backend);
}
run('web', '35', [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')], root);
