import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolveApiKey, zenexLiveAccess } from '../../lib/zenex';

interface VercelRequest extends IncomingMessage {
  query?: Record<string, string | string[]>;
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      meta: { code: 405, status: 'error' },
      data: null,
      message: 'Method not allowed. Use GET.',
      rid: '',
    });
  }

  const apiKey = resolveApiKey(
    req.headers['x-zenex-key'] || req.headers['mapikey']
  );
  const url = new URL(req.url || '/', 'http://localhost');
  const bypassCache =
    url.searchParams.get('refresh') === '1' ||
    req.query?.refresh === '1';

  try {
    const result = await zenexLiveAccess({ apiKey, bypassCache });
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
