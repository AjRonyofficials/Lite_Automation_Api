import type {
  AllocatedNumberRecord,
  ApiEnvelope,
  ConsoleHit,
  OtpRecord,
  ServiceAccessItem,
  TweaksConfig,
} from '../types';

const TWEAKS_STORAGE_KEY = 'zenex_sms_tweaks_v1';
const ALLOCATED_STORAGE_KEY = 'zenex_sms_allocated_v1';

export const DEFAULT_TWEAKS: TweaksConfig = {
  apiKeyOverride: '',
  customBaseUrl: '',
  autoRefreshSeconds: 2,
  maskNumbers: false,
  isNationalDefault: false,
  removePlusDefault: false,
};

export function loadTweaks(): TweaksConfig {
  try {
    const raw = localStorage.getItem(TWEAKS_STORAGE_KEY);
    if (!raw) return DEFAULT_TWEAKS;
    const parsed = JSON.parse(raw) as Partial<TweaksConfig>;
    return {
      apiKeyOverride: typeof parsed.apiKeyOverride === 'string' ? parsed.apiKeyOverride : '',
      customBaseUrl: typeof parsed.customBaseUrl === 'string' ? parsed.customBaseUrl : '',
      autoRefreshSeconds:
        parsed.autoRefreshSeconds === 2 ||
        parsed.autoRefreshSeconds === 5 ||
        parsed.autoRefreshSeconds === 10 ||
        parsed.autoRefreshSeconds === 0
          ? parsed.autoRefreshSeconds
          : 2,
      maskNumbers: Boolean(parsed.maskNumbers),
      isNationalDefault: Boolean(parsed.isNationalDefault),
      removePlusDefault: Boolean(parsed.removePlusDefault),
    };
  } catch {
    return DEFAULT_TWEAKS;
  }
}

export function saveTweaks(config: TweaksConfig): void {
  try {
    localStorage.setItem(TWEAKS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAllocatedHistory(): AllocatedNumberRecord[] {
  try {
    const raw = localStorage.getItem(ALLOCATED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AllocatedNumberRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveAllocatedHistory(items: AllocatedNumberRecord[]): void {
  try {
    localStorage.setItem(ALLOCATED_STORAGE_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // Ignore storage quota errors
  }
}

function buildHeaders(apiKeyOverride?: string): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKeyOverride && apiKeyOverride.trim()) {
    headers['x-zenex-key'] = apiKeyOverride.trim();
  }
  return headers;
}

async function safeFetchEnvelope<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<ApiEnvelope<T>> {
  try {
    const res = await fetch(input, init);
    const text = await res.text();
    const trimmed = text.trim();
    if (!trimmed) {
      return {
        meta: { code: res.status || 500, status: 'error' },
        data: null,
        message: res.statusText || 'Empty server response',
        rid: '',
      };
    }
    try {
      return JSON.parse(trimmed) as ApiEnvelope<T>;
    } catch {
      const isHtml = trimmed.startsWith('<');
      return {
        meta: { code: res.status || 500, status: 'error' },
        data: null,
        message: isHtml
          ? 'API returned HTML instead of JSON. Check Vercel /api/zenex function logs.'
          : trimmed.slice(0, 160),
        rid: '',
      };
    }
  } catch (err) {
    return {
      meta: { code: 500, status: 'error' },
      data: null,
      message: err instanceof Error ? err.message : 'Network request failed',
      rid: '',
    };
  }
}

export async function fetchServerStatus(): Promise<{ serverKeyConfigured: boolean }> {
  try {
    const res = await fetch('/api/zenex/status');
    if (!res.ok) {
      return { serverKeyConfigured: false };
    }
    const text = await res.text();
    const parsed = JSON.parse(text) as { serverKeyConfigured?: boolean };
    return { serverKeyConfigured: Boolean(parsed.serverKeyConfigured) };
  } catch {
    return { serverKeyConfigured: false };
  }
}

export async function allocateNumber(params: {
  rid: string;
  isNational?: boolean;
  removePlus?: boolean;
  apiKeyOverride?: string;
}): Promise<
  ApiEnvelope<{
    full_number: string;
    national_number: string;
    no_plus_number: string;
    country: string;
    operator: string;
    iso?: string;
    status?: string;
  }>
> {
  return safeFetchEnvelope('/api/zenex/getnum', {
    method: 'POST',
    headers: buildHeaders(params.apiKeyOverride),
    body: JSON.stringify({
      rid: params.rid,
      is_national: Boolean(params.isNational),
      remove_plus: Boolean(params.removePlus),
    }),
  });
}

export async function fetchLiveAccess(params?: {
  apiKeyOverride?: string;
  refresh?: boolean;
}): Promise<ApiEnvelope<{ cached: boolean; services: ServiceAccessItem[] }>> {
  const qs = params?.refresh ? '?refresh=1' : '';
  return safeFetchEnvelope(`/api/zenex/liveaccess${qs}`, {
    headers: buildHeaders(params?.apiKeyOverride),
  });
}

export async function fetchSuccessOtps(params?: {
  apiKeyOverride?: string;
}): Promise<ApiEnvelope<{ cached: boolean; otps: OtpRecord[] }>> {
  return safeFetchEnvelope('/api/zenex/success-otp', {
    headers: buildHeaders(params?.apiKeyOverride),
  });
}

export async function fetchConsoleHits(params?: {
  apiKeyOverride?: string;
  refresh?: boolean;
}): Promise<ApiEnvelope<{ cached: boolean; hits: ConsoleHit[] }>> {
  const qs = params?.refresh ? '?refresh=1' : '';
  return safeFetchEnvelope(`/api/zenex/console${qs}`, {
    headers: buildHeaders(params?.apiKeyOverride),
  });
}

export function extractOtpCode(message: string): string | null {
  if (!message) return null;
  // Match hyphenated codes like 889-774 or 313-452 first, or 4-8 digit codes
  const hyphenMatch = message.match(/\b(\d{3}-\d{3})\b/);
  if (hyphenMatch) return hyphenMatch[1].replace('-', '');
  const codeMatch = message.match(/\b(\d{4,8})\b/);
  if (codeMatch) return codeMatch[1];
  return null;
}

export function formatTimeAgo(timestampMs: number, nowMs: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function maskPhone(num: string, enabled: boolean): string {
  if (!enabled || num.length < 6) return num;
  return `${num.slice(0, 4)}****${num.slice(-3)}`;
}

export function rangeToRid(range: string): string {
  return range.replace(/x+$/i, '').trim();
}
