import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'sw-headers-middleware',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            if (req.url === '/sw.js' || req.url?.startsWith('/sw.js?')) {
              try {
                const fs = await import('fs');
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
                const fs = await import('fs');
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
