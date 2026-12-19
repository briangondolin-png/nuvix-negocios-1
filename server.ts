import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {registerHubRoutes} from './server/hubRoutes.ts';
import {injectMenuHead, registerMenuRoutes} from './server/menuRoutes.ts';

// Nuvix Negocio: un solo servidor para los dos módulos.
//  - Smart Hub (calificaciones):  /api/health, /api/config, /api/auth/*, /api/businesses/*, /api/feedback/*, /api/superadmin/*
//  - Menú QR:                     /api/me, /api/public/menus/*, /api/admin/*, /api/account/delete, /mq/{slug}/...
// Las rutas no se repiten entre módulos, así que cada uno sigue funcionando igual que antes.

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.use(express.json({limit: '2mb'}));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  registerHubRoutes(app);
  registerMenuRoutes(app);

  app.use('/api', (_req, res) => {
    res.status(404).json({error: 'Ruta de API no encontrada.'});
  });

  const httpServer = http.createServer(app);
  let vite: import('vite').ViteDevServer | null = null;

  if (!isProd) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    // En AI Studio (sin HMR) se sirve un cliente de Vite sin websocket para evitar parpadeos.
    if (disableHmr) {
      const noWsViteClient = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url) {
  return url;
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export class ErrorOverlay extends HTMLElement {}
`;
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(noWsViteClient);
      });
    }

    const {createServer: createViteServer} = await import('vite');
    vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : {server: httpServer},
        ws: disableHmr ? false : undefined,
      },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(process.cwd(), 'dist'), {index: false}));
  }

  // Todas las páginas: misma app; en /mq/{slug} se inyecta la instalación propia de ese menú.
  app.use(async (req, res, next) => {
    if (req.method !== 'GET' || req.originalUrl.startsWith('/api/')) {
      next();
      return;
    }
    try {
      const urlPath = req.originalUrl.split('?')[0];
      let template: string;
      if (vite) {
        template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
      } else {
        template = fs.readFileSync(path.resolve(process.cwd(), 'dist/index.html'), 'utf-8');
      }
      template = await injectMenuHead(urlPath, template);
      res.status(200).set({'Content-Type': 'text/html; charset=utf-8'}).end(template);
    } catch (err) {
      if (vite && err instanceof Error) vite.ssrFixStacktrace(err);
      next(err);
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Nuvix Negocio escuchando en http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('No se pudo iniciar el servidor:', err);
  process.exit(1);
});
