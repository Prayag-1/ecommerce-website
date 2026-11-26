import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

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
  plugins: [react(), analyticsTags(loadEnv(mode, process.cwd(), 'VITE_'))],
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
      }
    }
  }
}))
