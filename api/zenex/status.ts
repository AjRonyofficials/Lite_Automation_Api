import type { IncomingMessage, ServerResponse } from 'node:http';
import { isServerKeyConfigured } from '../../lib/zenex';

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

export default async function handler(req: IncomingMessage, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  return res.status(200).json({
    serverKeyConfigured: isServerKeyConfigured(),
  });
}
