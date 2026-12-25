import type { IncomingMessage, ServerResponse } from 'node:http';

interface ZenexResponseMeta {
  code: number;
  status: string;
}

interface NormalizedGetNumResponse {
  meta: ZenexResponseMeta;
  data: {
    full_number: string;
    national_number: string;
    no_plus_number: string;
    country: string;
    operator: string;
    iso?: string;
    status?: string;
  } | null;
  message: string;
  rid: string;
}

interface ServiceRangeDetail {
  range: string;
  tag: string;
  hits: number;
}

interface NormalizedServiceAccess {
  sid: string;
  ranges: string[];
  range_details: ServiceRangeDetail[];
  total_hits: number;
  last_at: number;
}

interface NormalizedLiveAccessResponse {
  meta: ZenexResponseMeta;
  data: {
    cached: boolean;
    services: NormalizedServiceAccess[];
  } | null;
  message: string;
  rid: string;
}

interface NormalizedOtpRecord {
  otp_id: string;
  number: string;
  message: string;
  time: number;
  created_at?: string;
  country?: string;
  operator?: string;
}

interface NormalizedSuccessOtpResponse {
  meta: ZenexResponseMeta;
  data: {
    cached: boolean;
    otps: NormalizedOtpRecord[];
  } | null;
  message: string;
  rid: string;
}

interface NormalizedConsoleHit {
  id: string;
  range: string;
  sid: string;
  message: string;
  country?: string;
  operator?: string;
  time: number;
}

interface NormalizedConsoleResponse {
  meta: ZenexResponseMeta;
  data: {
    cached: boolean;
    hits: NormalizedConsoleHit[];
  } | null;
  message: string;
  rid: string;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, unknown>;
}

const liveAccessCache = new Map<string, CacheEntry<NormalizedLiveAccessResponse>>();
const consoleCache = new Map<string, CacheEntry<NormalizedConsoleResponse>>();

const ZENEX_API_BASE = 'https://api.zenexnetwork.com/v1';
const ZENEX_BROADCAST_URL = 'https://www.zenexnetwork.com/api/v1/global-broadcast';

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function resolveApiKey(headerValue?: string | string[]): string {
  const headerKey = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (headerKey && headerKey.trim().length > 0) {
    return headerKey.trim();
  }
  return (process.env.ZENEX_API_KEY || '').trim();
}

function isServerKeyConfigured(): boolean {
  return Boolean((process.env.ZENEX_API_KEY || '').trim());
}

function normalizeTimestampMs(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 1e12 ? value * 1000 : value;
  }
  if (typeof value === 'string' && value.trim()) {
    const num = Number(value);
    if (Number.isFinite(num)) {
      return num < 1e12 ? num * 1000 : num;
    }
    const parsed = Date.parse(value.replace(' ', 'T') + (value.includes('Z') ? '' : 'Z'));
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return Date.now();
}

function deriveNationalNumber(noPlus: string, rawNational?: string): string {
  if (rawNational && rawNational.trim()) {
    return rawNational.replace(/^\+/, '').trim();
  }
  if (noPlus.length > 10) {
    return noPlus.slice(-10);
  }
  return noPlus;
}

function sanitizeRid(input: unknown): { rid: string; range: string } | null {
  if (typeof input !== 'string' && typeof input !== 'number') {
    return null;
  }
  const trimmed = String(input).trim();
  if (!trimmed) {
    return null;
  }
  const cleaned = trimmed.replace(/\s+/g, '');
  if (!/^[a-zA-Z0-9]{2,24}$/.test(cleaned)) {
    return null;
  }
  const rid = cleaned.replace(/x+$/i, '');
  if (!rid || !/^[0-9a-zA-Z]{2,18}$/.test(rid)) {
    return null;
  }
  return { rid, range: `${rid}XXX` };
}

async function fetchZenexJson(
  url: string,
  apiKey: string,
  init?: RequestInit
): Promise<{ status: number; ok: boolean; body: Record<string, unknown> }> {
  const response = await fetch(url, {
    ...init,
    headers: {
      mapikey: apiKey,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    signal: AbortSignal.timeout(15000),
  });

  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = { message: text || response.statusText };
  }

  return {
    status: response.status,
    ok: response.ok,
    body: parsed,
  };
}

async function readJsonBody(req: VercelLikeRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Uint8Array[] = [];
  for await (const chunk of req) {
    if (typeof chunk === 'string') {
      chunks.push(new TextEncoder().encode(chunk));
    } else {
      chunks.push(chunk as Uint8Array);
    }
  }
  const totalLen = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  const raw = new TextDecoder().decode(merged).trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

async function zenexGetNum(params: {
  apiKey: string;
  ridOrRange: unknown;
  isNational?: boolean;
  removePlus?: boolean;
}): Promise<{ status: number; payload: NormalizedGetNumResponse }> {
  const { apiKey, ridOrRange, isNational = false, removePlus = false } = params;
  if (!apiKey) {
    return {
      status: 401,
      payload: {
        meta: { code: 401, status: 'error' },
        data: null,
        message: 'Zenex API key is missing. Configure ZENEX_API_KEY on the server or in Tweaks.',
        rid: '',
      },
    };
  }

  const parsedInput = sanitizeRid(ridOrRange);
  if (!parsedInput) {
    return {
      status: 400,
      payload: {
        meta: { code: 400, status: 'error' },
        data: null,
        message: 'Invalid rid or range. Provide active range digits.',
        rid: '',
      },
    };
  }

  const { rid, range } = parsedInput;

  let res = await fetchZenexJson(`${ZENEX_API_BASE}/getnum`, apiKey, {
    method: 'POST',
    body: JSON.stringify({
      range,
      is_national: Boolean(isNational),
      remove_plus: Boolean(removePlus),
    }),
  });

  if (!res.ok && res.status === 400 && range !== rid) {
    res = await fetchZenexJson(`${ZENEX_API_BASE}/getnum`, apiKey, {
      method: 'POST',
      body: JSON.stringify({
        range: rid,
        is_national: Boolean(isNational),
        remove_plus: Boolean(removePlus),
      }),
    });
  }

  const rawData = (res.body.data as Record<string, unknown> | undefined) || undefined;
  const upstreamMessage =
    typeof res.body.message === 'string' && res.body.message.trim()
      ? res.body.message
      : res.ok
        ? 'number allocated'
        : 'failed to allocate number';

  if (!res.ok || !rawData) {
    return {
      status: res.status >= 400 ? res.status : 502,
      payload: {
        meta: { code: res.status >= 400 ? res.status : 502, status: 'error' },
        data: null,
        message: upstreamMessage,
        rid,
      },
    };
  }

  const rawFull = String(
    rawData.number || rawData.copy || rawData.full_number || ''
  ).trim();
  const noPlus = String(rawData.full_number || rawFull).replace(/^\+/, '').trim();
  const fullNumber = noPlus ? `+${noPlus}` : rawFull;
  const nationalNumber = deriveNationalNumber(
    noPlus,
    typeof rawData.national_number === 'string' ? rawData.national_number : undefined
  );

  return {
    status: 200,
    payload: {
      meta: { code: 200, status: 'ok' },
      data: {
        full_number: removePlus ? noPlus : fullNumber,
        national_number: nationalNumber,
        no_plus_number: noPlus,
        country: String(rawData.country || 'Unknown'),
        operator: String(rawData.operator || 'Unknown'),
        iso: typeof rawData.iso === 'string' ? rawData.iso : undefined,
        status: typeof rawData.status === 'string' ? rawData.status : 'pending',
      },
      message: 'number allocated',
      rid,
    },
  };
}

async function zenexConsole(params: {
  apiKey: string;
  bypassCache?: boolean;
}): Promise<{ status: number; payload: NormalizedConsoleResponse }> {
  const { apiKey, bypassCache = false } = params;
  if (!apiKey) {
    return {
      status: 401,
      payload: {
        meta: { code: 401, status: 'error' },
        data: null,
        message: 'Zenex API key is missing. Configure ZENEX_API_KEY on the server or in Tweaks.',
        rid: '',
      },
    };
  }

  const cacheKey = apiKey.slice(-8);
  const existing = consoleCache.get(cacheKey);
  if (!bypassCache && existing && existing.expiresAt > Date.now()) {
    return {
      status: 200,
      payload: {
        ...existing.value,
        data: existing.value.data
          ? { ...existing.value.data, cached: true }
          : null,
      },
    };
  }

  const res = await fetchZenexJson(ZENEX_BROADCAST_URL, apiKey, { method: 'GET' });
  if (!res.ok) {
    return {
      status: res.status >= 400 ? res.status : 502,
      payload: {
        meta: { code: res.status >= 400 ? res.status : 502, status: 'error' },
        data: null,
        message:
          typeof res.body.message === 'string'
            ? res.body.message
            : 'Failed to fetch Zenex global console feed',
        rid: '',
      },
    };
  }

  const rawRows = Array.isArray(res.body.data)
    ? (res.body.data as Array<Record<string, unknown>>)
    : [];

  const hits: NormalizedConsoleHit[] = rawRows.map((row, idx) => ({
    id: String(row.id || `hit_${idx}_${Date.now()}`),
    range: String(row.number || row.range || 'Unknown'),
    sid: String(row.service || row.sid || 'Unknown'),
    message: String(row.otp || row.message || ''),
    country: typeof row.country === 'string' ? row.country : undefined,
    operator: typeof row.operator === 'string' ? row.operator : undefined,
    time: normalizeTimestampMs(row.time),
  }));

  const payload: NormalizedConsoleResponse = {
    meta: { code: 200, status: 'ok' },
    data: {
      cached: false,
      hits,
    },
    message: 'ok',
    rid: 'console',
  };

  consoleCache.set(cacheKey, {
    value: payload,
    expiresAt: Date.now() + 5000,
  });

  return { status: 200, payload };
}

async function zenexLiveAccess(params: {
  apiKey: string;
  bypassCache?: boolean;
}): Promise<{ status: number; payload: NormalizedLiveAccessResponse }> {
  const { apiKey, bypassCache = false } = params;
  if (!apiKey) {
    return {
      status: 401,
      payload: {
        meta: { code: 401, status: 'error' },
        data: null,
        message: 'Zenex API key is missing. Configure ZENEX_API_KEY on the server or in Tweaks.',
        rid: '',
      },
    };
  }

  const cacheKey = apiKey.slice(-8);
  const existing = liveAccessCache.get(cacheKey);
  if (!bypassCache && existing && existing.expiresAt > Date.now()) {
    return {
      status: 200,
      payload: {
        ...existing.value,
        data: existing.value.data
          ? { ...existing.value.data, cached: true }
          : null,
      },
    };
  }

  const [rangesRes, broadcastRes] = await Promise.all([
    fetchZenexJson(`${ZENEX_API_BASE}/active-ranges`, apiKey, { method: 'GET' }),
    fetchZenexJson(ZENEX_BROADCAST_URL, apiKey, { method: 'GET' }).catch(() => null),
  ]);

  if (!rangesRes.ok) {
    return {
      status: rangesRes.status >= 400 ? rangesRes.status : 502,
      payload: {
        meta: { code: rangesRes.status >= 400 ? rangesRes.status : 502, status: 'error' },
        data: null,
        message:
          typeof rangesRes.body.message === 'string'
            ? rangesRes.body.message
            : 'Failed to fetch active ranges',
        rid: '',
      },
    };
  }

  const serviceLastAt = new Map<string, number>();
  if (broadcastRes && broadcastRes.ok && Array.isArray(broadcastRes.body.data)) {
    for (const row of broadcastRes.body.data as Array<Record<string, unknown>>) {
      const svc = String(row.service || row.sid || '').trim().toUpperCase();
      if (!svc) continue;
      const t = normalizeTimestampMs(row.time);
      const prev = serviceLastAt.get(svc) || 0;
      if (t > prev) serviceLastAt.set(svc, t);
    }
  }

  const dataObj = (rangesRes.body.data as Record<string, unknown> | undefined) || {};
  const activeRanges = Array.isArray(dataObj.active_ranges)
    ? (dataObj.active_ranges as Array<Record<string, unknown>>)
    : [];

  const grouped = new Map<
    string,
    {
      sid: string;
      ranges: string[];
      range_details: ServiceRangeDetail[];
      total_hits: number;
      last_at: number;
    }
  >();

  for (const item of activeRanges) {
    const sid = String(item.service || item.sid || 'Unknown').trim();
    const range = String(item.range || '').trim();
    if (!range) continue;
    const tag = String(item.tag || 'General').trim();
    const hits = Number(item.hits) || 0;

    let entry = grouped.get(sid.toUpperCase());
    if (!entry) {
      entry = {
        sid,
        ranges: [],
        range_details: [],
        total_hits: 0,
        last_at: serviceLastAt.get(sid.toUpperCase()) || Date.now(),
      };
      grouped.set(sid.toUpperCase(), entry);
    }

    if (!entry.ranges.includes(range)) {
      entry.ranges.push(range);
      entry.range_details.push({ range, tag, hits });
    }
    entry.total_hits += hits;
  }

  const services: NormalizedServiceAccess[] = Array.from(grouped.values()).sort(
    (a, b) => b.total_hits - a.total_hits
  );

  const payload: NormalizedLiveAccessResponse = {
    meta: { code: 200, status: 'ok' },
    data: {
      cached: Boolean(rangesRes.body.cached),
      services,
    },
    message: 'ok',
    rid: 'liveaccess',
  };

  liveAccessCache.set(cacheKey, {
    value: payload,
    expiresAt: Date.now() + 60000,
  });

  return { status: 200, payload };
}

async function zenexSuccessOtp(params: {
  apiKey: string;
}): Promise<{ status: number; payload: NormalizedSuccessOtpResponse }> {
  const { apiKey } = params;
  if (!apiKey) {
    return {
      status: 401,
      payload: {
        meta: { code: 401, status: 'error' },
        data: null,
        message: 'Zenex API key is missing. Configure ZENEX_API_KEY on the server or in Tweaks.',
        rid: '',
      },
    };
  }

  const res = await fetchZenexJson(`${ZENEX_API_BASE}/numsuccess/info`, apiKey, {
    method: 'GET',
  });

  if (!res.ok) {
    return {
      status: res.status >= 400 ? res.status : 502,
      payload: {
        meta: { code: res.status >= 400 ? res.status : 502, status: 'error' },
        data: null,
        message:
          typeof res.body.message === 'string'
            ? res.body.message
            : 'Failed to fetch Zenex OTP payloads',
        rid: '',
      },
    };
  }

  const rawData = (res.body.data as Record<string, unknown> | undefined) || {};
  const rawOtps = Array.isArray(rawData.otps)
    ? (rawData.otps as Array<Record<string, unknown>>)
    : [];

  const otps: NormalizedOtpRecord[] = rawOtps.slice(0, 50).map((item, idx) => ({
    otp_id: String(item.nid || item.otp_id || `otp_${idx}`),
    number: String(item.number || '').replace(/^\+/, ''),
    message: String(item.otp || item.message || ''),
    time: normalizeTimestampMs(item.created_at || item.time),
    created_at: typeof item.created_at === 'string' ? item.created_at : undefined,
    country: typeof item.country === 'string' ? item.country : undefined,
    operator: typeof item.operator === 'string' ? item.operator : undefined,
  }));

  return {
    status: 200,
    payload: {
      meta: { code: 200, status: 'ok' },
      data: {
        cached: false,
        otps,
      },
      message: 'ok',
      rid: 'success-otp',
    },
  };
}

export default async function handler(req: VercelLikeRequest, res: ServerResponse) {
  const url = new URL(req.url || '/', 'http://localhost');
  const rawQueryEndpoint = Array.isArray(req.query?.endpoint)
    ? req.query?.endpoint[0]
    : req.query?.endpoint;
  const queryEndpoint =
    (typeof rawQueryEndpoint === 'string' && rawQueryEndpoint) ||
    url.searchParams.get('endpoint') ||
    '';
  const pathSegment = url.pathname.split('/').filter(Boolean).pop() || '';
  const endpoint = (queryEndpoint || pathSegment).toLowerCase();

  const apiKey = resolveApiKey(
    req.headers['x-zenex-key'] || req.headers['mapikey']
  );

  try {
    if (endpoint === 'status') {
      if (req.method !== 'GET') {
        return sendJson(res, 405, {
          meta: { code: 405, status: 'error' },
          data: null,
          message: 'Method not allowed. Use GET.',
          rid: '',
        });
      }
      return sendJson(res, 200, {
        serverKeyConfigured: isServerKeyConfigured(),
      });
    }

    if (endpoint === 'getnum') {
      if (req.method !== 'POST') {
        return sendJson(res, 405, {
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
        return sendJson(res, 400, {
          meta: { code: 400, status: 'error' },
          data: null,
          message: 'Invalid JSON request body.',
          rid: '',
        });
      }
      const result = await zenexGetNum({
        apiKey,
        ridOrRange: body.rid ?? body.range,
        isNational: Boolean(body.is_national),
        removePlus: Boolean(body.remove_plus),
      });
      return sendJson(res, result.status, result.payload);
    }

    if (endpoint === 'liveaccess') {
      if (req.method !== 'GET') {
        return sendJson(res, 405, {
          meta: { code: 405, status: 'error' },
          data: null,
          message: 'Method not allowed. Use GET.',
          rid: '',
        });
      }
      const bypassCache =
        url.searchParams.get('refresh') === '1' || req.query?.refresh === '1';
      const result = await zenexLiveAccess({ apiKey, bypassCache });
      return sendJson(res, result.status, result.payload);
    }

    if (endpoint === 'success-otp') {
      if (req.method !== 'GET') {
        return sendJson(res, 405, {
          meta: { code: 405, status: 'error' },
          data: null,
          message: 'Method not allowed. Use GET.',
          rid: '',
        });
      }
      const result = await zenexSuccessOtp({ apiKey });
      return sendJson(res, result.status, result.payload);
    }

    if (endpoint === 'console') {
      if (req.method !== 'GET') {
        return sendJson(res, 405, {
          meta: { code: 405, status: 'error' },
          data: null,
          message: 'Method not allowed. Use GET.',
          rid: '',
        });
      }
      const bypassCache =
        url.searchParams.get('refresh') === '1' || req.query?.refresh === '1';
      const result = await zenexConsole({ apiKey, bypassCache });
      return sendJson(res, result.status, result.payload);
    }

    return sendJson(res, 404, {
      meta: { code: 404, status: 'error' },
      data: null,
      message: `Unknown Zenex endpoint: ${endpoint}`,
      rid: '',
    });
  } catch (error) {
    return sendJson(res, 502, {
      meta: { code: 502, status: 'error' },
      data: null,
      message:
        error instanceof Error ? error.message : 'Upstream Zenex request failed.',
      rid: '',
    });
  }
}
