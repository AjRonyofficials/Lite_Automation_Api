import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolveApiKey, zenexGetNum } from '../../lib/zenex';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[]>;
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      meta: { code: 405, status: 'error' },
      data: null,
      message: 'Method not allowed. Use POST.',
      rid: '',
    });
  }

  let body: Record<string, unknown> = {};
  try {
    body = await readJsonBody(req);
  } catch {
    return res.status(400).json({
      meta: { code: 400, status: 'error' },
      data: null,
      message: 'Invalid JSON request body.',
      rid: '',
    });
  }

  const apiKey = resolveApiKey(
    req.headers['x-zenex-key'] || req.headers['mapikey']
  );

  try {
    const result = await zenexGetNum({
      apiKey,
      ridOrRange: body.rid ?? body.range,
      isNational: Boolean(body.is_national),
      removePlus: Boolean(body.remove_plus),
    });
    return res.status(result.status).json(result.payload);
  } catch (error) {
    return res.status(502).json({
      meta: { code: 502, status: 'error' },
      data: null,
      message: error instanceof Error ? error.message : 'Upstream Zenex request failed.',
      rid: '',
    });
  }
}
