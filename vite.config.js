import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, readdirSync } from 'fs'
import { fileURLToPath } from 'url'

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

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), brandHtml(), analyticsTags(loadEnv(mode, process.cwd(), 'VITE_'))],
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
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false
      },
      // Uploaded images are served by the backend
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false
      }
    }
  }
}))
