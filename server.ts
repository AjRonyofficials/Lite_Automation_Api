import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isServerKeyConfigured,
  resolveApiKey,
  zenexConsole,
  zenexGetNum,
  zenexLiveAccess,
  zenexSuccessOtp,
} from './lib/zenex.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '256kb' }));

  app.get('/api/zenex/status', (_req, res) => {
    res.json({
      serverKeyConfigured: isServerKeyConfigured(),
    });
  });

  app.post('/api/zenex/getnum', async (req, res) => {
    const apiKey = resolveApiKey(
      req.headers['x-zenex-key'] || req.headers['mapikey']
    );
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const result = await zenexGetNum({
        apiKey,
        ridOrRange: body.rid ?? body.range,
        isNational: Boolean(body.is_national),
        removePlus: Boolean(body.remove_plus),
      });
      res.status(result.status).json(result.payload);
    } catch (error) {
      res.status(502).json({
        meta: { code: 502, status: 'error' },
        data: null,
        message:
          error instanceof Error ? error.message : 'Upstream Zenex request failed.',
        rid: '',
      });
    }
  });

  app.get('/api/zenex/liveaccess', async (req, res) => {
    const apiKey = resolveApiKey(
      req.headers['x-zenex-key'] || req.headers['mapikey']
    );
    const bypassCache = req.query.refresh === '1';
    try {
      const result = await zenexLiveAccess({ apiKey, bypassCache });
      res.status(result.status).json(result.payload);
    } catch (error) {
      res.status(502).json({
        meta: { code: 502, status: 'error' },
        data: null,
        message:
          error instanceof Error ? error.message : 'Upstream Zenex request failed.',
        rid: '',
      });
    }
  });

  app.get('/api/zenex/success-otp', async (req, res) => {
    const apiKey = resolveApiKey(
      req.headers['x-zenex-key'] || req.headers['mapikey']
    );
    try {
      const result = await zenexSuccessOtp({ apiKey });
      res.status(result.status).json(result.payload);
    } catch (error) {
      res.status(502).json({
        meta: { code: 502, status: 'error' },
        data: null,
        message:
          error instanceof Error ? error.message : 'Upstream Zenex request failed.',
        rid: '',
      });
    }
  });

  app.get('/api/zenex/console', async (req, res) => {
    const apiKey = resolveApiKey(
      req.headers['x-zenex-key'] || req.headers['mapikey']
    );
    const bypassCache = req.query.refresh === '1';
    try {
      const result = await zenexConsole({ apiKey, bypassCache });
      res.status(result.status).json(result.payload);
    } catch (error) {
      res.status(502).json({
        meta: { code: 502, status: 'error' },
        data: null,
        message:
          error instanceof Error ? error.message : 'Upstream Zenex request failed.',
        rid: '',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZENEX SMS server listening on port ${PORT}`);
  });
}

startServer();
