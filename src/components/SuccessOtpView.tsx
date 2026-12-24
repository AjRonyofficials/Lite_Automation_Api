import { useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { CopyButton } from './CopyButton';
import { extractOtpCode, maskPhone } from '../lib/api';
import type { OtpRecord } from '../types';

interface SuccessOtpViewProps {
  otps: OtpRecord[];
  loading: boolean;
  maskNumbers: boolean;
  autoRefreshSeconds: number;
  autoRefreshEnabled: boolean;
  onToggleAutoRefresh: () => void;
  onRefresh: () => void;
}

export function SuccessOtpView({
  otps,
  loading,
  maskNumbers,
  autoRefreshSeconds,
  autoRefreshEnabled,
  onToggleAutoRefresh,
  onRefresh,
}: SuccessOtpViewProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return otps;
    return otps.filter(
      (item) =>
        item.number.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q) ||
        (item.country || '').toLowerCase().includes(q)
    );
  }, [otps, query]);

  const intervalLabel = autoRefreshSeconds > 0 ? `${autoRefreshSeconds}s` : '2s';

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-zinc-400 tabular-nums">
          {filtered.length} OTPs · last 50
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className={`px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
              autoRefreshEnabled
                ? 'border-blue-500/60 bg-blue-600/15 text-blue-400'
                : 'border-white/[0.1] bg-[#141418] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Auto {intervalLabel}: {autoRefreshEnabled ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/[0.1] bg-[#141418] text-xs sm:text-sm font-medium text-zinc-200 hover:bg-white/[0.07] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search number or SMS text..."
          className="w-full rounded-lg border border-white/[0.09] bg-[#0e0e12] pl-10 pr-4 py-2 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* OTP Table */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs text-zinc-400">
                <th className="py-3 px-4 font-medium whitespace-nowrap">Number</th>
                <th className="py-3 px-4 font-medium">Message</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Code</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs sm:text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-10 px-4 text-center text-zinc-500">
                    {loading ? 'Loading OTP payloads...' : 'No OTP records found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const code = extractOtpCode(item.message);
                  return (
                    <tr key={item.otp_id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 font-mono text-zinc-100 whitespace-nowrap">
                        {maskPhone(item.number, maskNumbers)}
                      </td>
                      <td className="py-3 px-4 text-zinc-300 max-w-[440px] truncate">
                        {item.message}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <CopyButton
                          text={code || item.message}
                          label={code || 'Copy'}
                          compact
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
