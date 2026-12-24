export type NavPage =
  | 'dashboard'
  | 'get-number'
  | 'console'
  | 'success-otp'
  | 'access-list'
  | 'api-docs'
  | 'tweaks';

export interface AllocatedNumberRecord {
  id: string;
  rid: string;
  full_number: string;
  national_number: string;
  no_plus_number: string;
  country: string;
  operator: string;
  iso?: string;
  created_at: number;
}

export interface ServiceRangeDetail {
  range: string;
  tag: string;
  hits: number;
}

export interface ServiceAccessItem {
  sid: string;
  ranges: string[];
  range_details: ServiceRangeDetail[];
  total_hits: number;
  last_at: number;
}

export interface OtpRecord {
  otp_id: string;
  number: string;
  message: string;
  time: number;
  created_at?: string;
  country?: string;
  operator?: string;
}

export interface ConsoleHit {
  id: string;
  range: string;
  sid: string;
  message: string;
  country?: string;
  operator?: string;
  time: number;
}

export interface TweaksConfig {
  apiKeyOverride: string;
  customBaseUrl: string;
  autoRefreshSeconds: 2 | 5 | 10 | 0;
  maskNumbers: boolean;
  isNationalDefault: boolean;
  removePlusDefault: boolean;
}

export interface ApiEnvelope<T> {
  meta: {
    code: number;
    status: string;
  };
  data: T | null;
  message: string;
  rid: string;
}
