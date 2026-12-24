import { useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { formatTimeAgo, rangeToRid } from '../lib/api';
import type { ServiceAccessItem } from '../types';

interface AccessListViewProps {
  services: ServiceAccessItem[];
  cached: boolean;
  loading: boolean;
  onRefresh: () => void;
  onPickRange: (rid: string) => void;
}

export function AccessListView({
  services,
  cached,
  loading,
  onRefresh,
  onPickRange,
}: AccessListViewProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return services;
    return services.filter(
      (svc) =>
        svc.sid.toLowerCase().includes(q) ||
        svc.ranges.some((r) => r.toLowerCase().includes(q))
    );
  }, [services, query]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-zinc-400 tabular-nums">
          {filtered.length} services · {cached ? 'cached 60s' : 'live 60s'}
        </p>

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

      {/* Filter */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by service name or range prefix..."
          className="w-full rounded-lg border border-white/[0.09] bg-[#0e0e12] pl-10 pr-4 py-2 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Access table */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs text-zinc-400">
                <th className="py-3 px-4 font-medium whitespace-nowrap">Service</th>
                <th className="py-3 px-4 font-medium">Ranges</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">
                  Last active
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs sm:text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-10 px-4 text-center text-zinc-500">
                    {loading ? 'Loading active services...' : 'No active services found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((svc) => (
                  <tr key={svc.sid} className="align-top hover:bg-white/[0.015] transition-colors">
                    <td className="py-3.5 px-4 font-medium text-zinc-100 whitespace-nowrap">
                      {svc.sid}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-2">
                        {svc.ranges.map((range) => (
                          <button
                            key={range}
                            type="button"
                            onClick={() => onPickRange(rangeToRid(range))}
                            title={`Allocate number for ${range}`}
                            className="px-2.5 py-1.5 rounded-lg border border-white/[0.1] bg-[#141418] font-mono text-xs text-zinc-200 hover:border-blue-500/60 hover:bg-blue-600/15 hover:text-blue-300 transition-colors whitespace-nowrap"
                          >
                            {range}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right text-zinc-400 tabular-nums whitespace-nowrap">
                      {formatTimeAgo(svc.last_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
