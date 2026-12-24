import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolveApiKey, zenexSuccessOtp } from '../../lib/zenex';

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: IncomingMessage, res: VercelResponse) {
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

  try {
    const result = await zenexSuccessOtp({ apiKey });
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
