import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {SEO_ROUTES, injectSeoIntoHtml, normalizeSeoPath} from './src/data/seoMeta';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'route-seo-html-plugin',
        transformIndexHtml: {
          order: 'post',
          handler(html, ctx) {
            const urlPath = ctx.originalUrl ? ctx.originalUrl.split('?')[0] : '/';
            return injectSeoIntoHtml(html, urlPath);
          },
        },
        closeBundle() {
          const distDir = path.resolve(__dirname, 'dist');
          const indexPath = path.join(distDir, 'index.html');
          if (!fs.existsSync(indexPath)) return;

          const baseHtml = fs.readFileSync(indexPath, 'utf-8');
          for (const route of Object.keys(SEO_ROUTES)) {
            if (route === '/') continue;
            const slug = route.replace(/^\/+|\/+$/g, '');
            if (!slug) continue;
            const routeHtml = injectSeoIntoHtml(baseHtml, route);
            // Write flat HTML file (e.g. dist/holidays.html) so Cloudflare serves HTTP 200 at /holidays
            fs.writeFileSync(path.join(distDir, `${slug}.html`), routeHtml, 'utf-8');
          }
        },
      },
      {
        name: 'sw-headers-middleware',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            if (req.url === '/sw.js' || req.url?.startsWith('/sw.js?')) {
              try {
                const swPath = path.resolve(__dirname, 'public/sw.js');
                if (fs.existsSync(swPath)) {
                  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
                  res.setHeader('Service-Worker-Allowed', '/');
                  res.setHeader('Cache-Control', 'no-cache');
                  res.statusCode = 200;
                  fs.createReadStream(swPath).pipe(res);
                  return;
                }
              } catch (_) {}
            }
            next();
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use(async (req, res, next) => {
            if (req.url === '/sw.js' || req.url?.startsWith('/sw.js?')) {
              try {
                const swPath = path.resolve(__dirname, 'dist/sw.js');
                if (fs.existsSync(swPath)) {
                  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
                  res.setHeader('Service-Worker-Allowed', '/');
                  res.setHeader('Cache-Control', 'no-cache');
                  res.statusCode = 200;
                  fs.createReadStream(swPath).pipe(res);
                  return;
                }
              } catch (_) {}
            }
            const cleanPath = normalizeSeoPath(req.url || '/');
            if (cleanPath !== '/' && SEO_ROUTES[cleanPath]) {
              const routeHtmlPath = path.resolve(__dirname, `dist/${cleanPath.slice(1)}.html`);
              if (fs.existsSync(routeHtmlPath)) {
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.statusCode = 200;
                fs.createReadStream(routeHtmlPath).pipe(res);
                return;
              }
            }
            next();
          });
        },
      },
    ],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: true as const,
    },
  };
});
