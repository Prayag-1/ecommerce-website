import { defineConfig, loadEnv, createLogger } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, readdirSync } from 'fs'
import { fileURLToPath } from 'url'
import apiDevServer from './scripts/api-dev-server.mjs'

const store = JSON.parse(readFileSync(new URL('./store.config.json', import.meta.url), 'utf8'))
const escapeHtml = (v) => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

// Brand images are also published unhashed at /brand/<file>, so emails can
// link to the logo with a stable URL (store.config.json email.logo)
const brandDir = fileURLToPath(new URL('./src/assets/brand/', import.meta.url))
const brandFiles = () => readdirSync(brandDir).filter(f => /\.(png|jpe?g|svg|webp|gif)$/i.test(f))

// Page title, favicon and web fonts from store.config.json
const brandHtml = () => ({
  name: 'brand-html',
  configureServer(server) {
    server.middlewares.use('/brand/', (req, res, next) => {
      const file = decodeURIComponent((req.url || '').split('?')[0].replace(/^\//, ''))
      if (!brandFiles().includes(file)) return next()
      res.setHeader('Content-Type', file.endsWith('.svg') ? 'image/svg+xml' : `image/${file.split('.').pop().replace('jpg', 'jpeg')}`)
      res.end(readFileSync(brandDir + file))
    })
  },
  generateBundle() {
    for (const file of brandFiles()) {
      this.emitFile({ type: 'asset', fileName: `brand/${file}`, source: readFileSync(brandDir + file) })
    }
  },
  transformIndexHtml: {
    order: 'pre',
    handler(html) {
      const favicon = `/src/assets/brand/${store.logo?.favicon || 'favicon.png'}`
      const fonts = store.fonts?.googleFontsUrl
        ? `<link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="${escapeHtml(store.fonts.googleFontsUrl)}" />`
        : ''
      return html
        .replace('__STORE_NAME__', escapeHtml(store.name))
        .replace('__STORE_FAVICON__', favicon)
        .replace('<!-- __STORE_FONTS__ -->', fonts)
    }
  }
})

// Adds Google Analytics, Meta Pixel and Google site-verification tags to
// index.html when their IDs are set in the environment (.env.production).
// Nothing is added when an ID is missing, so local builds send no tracking.
const analyticsTags = (env) => ({
  name: 'analytics-tags',
  transformIndexHtml() {
    const tags = [];
    const safe = (v) => String(v).replace(/[^A-Za-z0-9_-]/g, '');
    if (env.VITE_GOOGLE_SITE_VERIFICATION) {
      tags.push({ tag: 'meta', attrs: { name: 'google-site-verification', content: safe(env.VITE_GOOGLE_SITE_VERIFICATION) }, injectTo: 'head' });
    }
    if (env.VITE_GA_ID) {
      const id = safe(env.VITE_GA_ID);
      tags.push({ tag: 'script', attrs: { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${id}` }, injectTo: 'head' });
      tags.push({ tag: 'script', children: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');`, injectTo: 'head' });
    }
    if (env.VITE_META_PIXEL_ID) {
      const id = safe(env.VITE_META_PIXEL_ID);
      tags.push({ tag: 'script', children: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${id}');fbq('track','PageView');`, injectTo: 'head' });
      tags.push({ tag: 'noscript', children: `<img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${id}&ev=PageView&noscript=1"/>`, injectTo: 'body-prepend' });
    }
    return tags;
  }
});

// Where /api is forwarded in development (API_PROXY_TARGET overrides it,
// e.g. to run a second copy of the API on another port)
const API_TARGET = process.env.API_PROXY_TARGET || 'http://localhost:5000';

// In development the API is started with the site and requests wait while it
// starts or restarts (scripts/api-dev-server.mjs). If it still can't be
// reached, the API has crashed: say so once (instead of a stack trace per
// request) and answer the browser with a 503 the app already handles
const autostartOff = process.env.API_AUTOSTART === '0';
let apiDownWarnedAt = 0;
const explainApiDown = (proxy) => {
  proxy.on('error', (err, req, res) => {
    if (Date.now() - apiDownWarnedAt > 10000) {
      apiDownWarnedAt = Date.now();
      console.warn(`\n[api] Can't reach the API at ${API_TARGET} (${err.code || err.message}).` +
        (autostartOff
          ? `\n      API_AUTOSTART=0 is set, so start it yourself: "npm run dev" in backend/.\n`
          : `\n      It has probably crashed: see the [api] messages above. Saving a backend file restarts it.\n`));
    }
    if (res && !res.headersSent && typeof res.writeHead === 'function') {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'The store is temporarily unavailable. Please try again in a moment.' }));
    }
  });
};

// Vite also prints a stack trace for every failed proxy request; the line
// above already explains it, so leave those out
const logger = createLogger();
const logError = logger.error;
logger.error = (msg, options) => {
  if (typeof msg === 'string' && msg.includes('http proxy error')) return;
  logError(msg, options);
};

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  customLogger: logger,
  plugins: [apiDevServer(API_TARGET), react(), brandHtml(), analyticsTags(loadEnv(mode, process.cwd(), 'VITE_'))],
  build: {
    sourcemap: true,
    rollupOptions: {
      output: {
        // Put big third-party libraries in their own files so browsers can
        // cache them separately from the app code (which changes more often).
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (/node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react-vendor';
          if (id.includes('@radix-ui')) return 'radix';
          if (id.includes('@tanstack')) return 'tanstack';
        }
      }
    }
  },
  server: {
    proxy: {
      '/api': {
        target: API_TARGET,
        changeOrigin: true,
        secure: false,
        configure: explainApiDown
      },
      // Search-engine files are generated by the backend
      '/robots.txt': { target: API_TARGET, changeOrigin: true, configure: explainApiDown },
      '/sitemap.xml': { target: API_TARGET, changeOrigin: true, configure: explainApiDown },
      // Uploaded images are served by the backend
      '/uploads': {
        target: API_TARGET,
        changeOrigin: true,
        secure: false,
        configure: explainApiDown
      }
    }
  }
}))
