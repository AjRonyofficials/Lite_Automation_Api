import { useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { CopyButton } from './CopyButton';
import { extractOtpCode, formatTimeAgo, maskPhone } from '../lib/api';
import type {
  AllocatedNumberRecord,
  ConsoleHit,
  NavPage,
  OtpRecord,
  ServiceAccessItem,
} from '../types';

interface DashboardViewProps {
  services: ServiceAccessItem[];
  otps: OtpRecord[];
  hits: ConsoleHit[];
  allocatedHistory: AllocatedNumberRecord[];
  loading: boolean;
  maskNumbers: boolean;
  onRefreshAll: () => void;
  onAllocate: (rid: string) => Promise<AllocatedNumberRecord | null>;
  onNavigate: (page: NavPage) => void;
  allocateError: string | null;
  allocating: boolean;
}

export function DashboardView({
  services,
  otps,
  hits,
  allocatedHistory,
  loading,
  maskNumbers,
  onRefreshAll,
  onAllocate,
  onNavigate,
  allocateError,
  allocating,
}: DashboardViewProps) {
  const [rid, setRid] = useState('');
  const [latestAllocated, setLatestAllocated] = useState<AllocatedNumberRecord | null>(null);

  const liveSampleRange = services[0]?.ranges[0] || hits[0]?.range || '';
  const suggestedRid = liveSampleRange.replace(/x+$/i, '').trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rid.trim() || allocating) return;
    const record = await onAllocate(rid.trim());
    if (record) {
      setLatestAllocated(record);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top 2x2 / 4-column metric card */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-white/[0.07]">
          <div className="p-4 sm:p-5">
            <p className="text-xs sm:text-sm text-zinc-400">Active services</p>
            <p className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100 tabular-nums">
              {services.length}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs sm:text-sm text-zinc-400">Success OTPs</p>
            <p className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100 tabular-nums">
              {otps.length}
            </p>
          </div>
          <div className="p-4 sm:p-5 border-t lg:border-t-0 border-white/[0.07]">
            <p className="text-xs sm:text-sm text-zinc-400">Console hits</p>
            <p className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100 tabular-nums">
              {hits.length}
            </p>
          </div>
          <div className="p-4 sm:p-5 border-t lg:border-t-0 border-white/[0.07]">
            <p className="text-xs sm:text-sm text-zinc-400">Allocated saved</p>
            <p className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100 tabular-nums">
              {allocatedHistory.length}
            </p>
          </div>
        </div>
      </section>

      {/* Quick get number */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] sm:text-base font-semibold text-zinc-100">
            Quick get number
          </h2>
          <button
            type="button"
            onClick={onRefreshAll}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/[0.1] bg-[#141418] text-xs sm:text-sm font-medium text-zinc-200 hover:bg-white/[0.07] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            value={rid}
            onChange={(e) => setRid(e.target.value)}
            placeholder={suggestedRid ? `Range ID (e.g. ${suggestedRid})` : 'Enter Range ID'}
            className="w-full rounded-lg border border-white/[0.1] bg-[#09090b] px-3.5 py-2.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={allocating || !rid.trim()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {allocating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Allocating...</span>
              </>
            ) : (
              <>
                <span>Get Number</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        {allocateError && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs sm:text-sm text-red-300">
            {allocateError}
          </div>
        )}

        {latestAllocated && (
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Number allocated</span>
              </div>
              <span className="text-xs text-zinc-400">
                {latestAllocated.country} · {latestAllocated.operator}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-base sm:text-lg font-semibold text-zinc-100">
                {latestAllocated.full_number}
              </span>
              <div className="flex items-center gap-2">
                <CopyButton text={latestAllocated.full_number} label="Copy" compact />
                <CopyButton text={latestAllocated.no_plus_number} label="No +" compact />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Recent OTPs */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/[0.07]">
          <h2 className="text-[15px] sm:text-base font-semibold text-zinc-100">Recent OTPs</h2>
          <button
            type="button"
            onClick={() => onNavigate('success-otp')}
            className="text-xs sm:text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap"
          >
            View all
          </button>
        </div>

        {otps.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-zinc-500">
            {loading ? 'Loading recent OTPs...' : 'No OTP payloads received yet.'}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {otps.slice(0, 6).map((otp) => {
              const code = extractOtpCode(otp.message);
              return (
                <div
                  key={otp.otp_id}
                  className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="min-w-0 flex-1 flex items-center gap-3 sm:gap-5">
                    <span className="font-mono text-xs sm:text-sm text-zinc-100 whitespace-nowrap shrink-0">
                      {maskPhone(otp.number, maskNumbers)}
                    </span>
                    <span className="text-xs sm:text-sm text-zinc-400 truncate">
                      {otp.message}
                    </span>
                  </div>
                  <CopyButton
                    text={code || otp.message}
                    label={code || 'Copy'}
                    compact
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Live console */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/[0.07]">
          <h2 className="text-[15px] sm:text-base font-semibold text-zinc-100">Live console</h2>
          <button
            type="button"
            onClick={() => onNavigate('console')}
            className="text-xs sm:text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap"
          >
            Open console
          </button>
        </div>

        {hits.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-zinc-500">
            {loading ? 'Loading live console...' : 'No global console hits available.'}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {hits.slice(0, 6).map((hit) => (
              <div
                key={hit.id}
                className="grid grid-cols-[1fr_auto_auto] sm:grid-cols-[180px_1fr_auto] items-center gap-3 px-4 sm:px-5 py-3 hover:bg-white/[0.02] transition-colors text-xs sm:text-sm"
              >
                <span className="font-medium text-zinc-100 truncate">{hit.sid}</span>
                <span className="font-mono text-zinc-300 whitespace-nowrap">{hit.range}</span>
                <span className="text-zinc-400 tabular-nums whitespace-nowrap text-right">
                  {formatTimeAgo(hit.time)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
