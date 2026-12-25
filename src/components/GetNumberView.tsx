import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Trash2 } from 'lucide-react';
import { CopyButton } from './CopyButton';
import { formatTimeAgo, rangeToRid } from '../lib/api';
import type { AllocatedNumberRecord, ServiceAccessItem } from '../types';

interface GetNumberViewProps {
  prefillRid: string;
  services: ServiceAccessItem[];
  allocatedHistory: AllocatedNumberRecord[];
  onAllocate: (
    rid: string,
    opts?: { isNational?: boolean; removePlus?: boolean }
  ) => Promise<AllocatedNumberRecord | null>;
  onDeleteRecord: (id: string) => void;
  onClearHistory: () => void;
  allocating: boolean;
  allocateError: string | null;
  isNationalDefault: boolean;
  removePlusDefault: boolean;
}

export function GetNumberView({
  prefillRid,
  services,
  allocatedHistory,
  onAllocate,
  onDeleteRecord,
  onClearHistory,
  allocating,
  allocateError,
  isNationalDefault,
  removePlusDefault,
}: GetNumberViewProps) {
  const [rid, setRid] = useState(prefillRid);
  const [isNational, setIsNational] = useState(isNationalDefault);
  const [removePlus, setRemovePlus] = useState(removePlusDefault);
  const [latestAllocated, setLatestAllocated] = useState<AllocatedNumberRecord | null>(null);

  const liveSuggestedRid = services[0]?.ranges[0]
    ? rangeToRid(services[0].ranges[0])
    : '';

  useEffect(() => {
    if (prefillRid) {
      setRid(prefillRid);
    }
  }, [prefillRid]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rid.trim() || allocating) return;
    const record = await onAllocate(rid.trim(), { isNational, removePlus });
    if (record) {
      setLatestAllocated(record);
    }
  };

  return (
    <div className="space-y-5">
      {/* Allocation Form Card */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 space-y-4">
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            value={rid}
            onChange={(e) => setRid(e.target.value)}
            placeholder={liveSuggestedRid ? `Enter rid (e.g. ${liveSuggestedRid})` : 'Enter rid'}
            className="w-full rounded-lg border border-white/[0.1] bg-[#09090b] px-3.5 py-2.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />

          <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isNational}
                onChange={(e) => setIsNational(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-[#09090b] text-blue-600 focus:ring-blue-500"
              />
              <span>National format (is_national)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={removePlus}
                onChange={(e) => setRemovePlus(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-[#09090b] text-blue-600 focus:ring-blue-500"
              />
              <span>Remove + prefix (remove_plus)</span>
            </label>
          </div>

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
              <span>Get Number</span>
            )}
          </button>
        </form>

        {allocateError && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs sm:text-sm text-red-300">
            {allocateError}
          </div>
        )}

        {latestAllocated && (
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Allocated · RID {latestAllocated.rid}</span>
              </div>
              <span className="text-xs text-zinc-400">
                {latestAllocated.country} · {latestAllocated.operator}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-lg border border-white/[0.08] bg-[#09090b] p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-zinc-500">Full</p>
                  <p className="font-mono text-sm text-zinc-100 truncate">
                    {latestAllocated.full_number}
                  </p>
                </div>
                <CopyButton text={latestAllocated.full_number} compact />
              </div>

              <div className="rounded-lg border border-white/[0.08] bg-[#09090b] p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-zinc-500">No Plus</p>
                  <p className="font-mono text-sm text-zinc-100 truncate">
                    {latestAllocated.no_plus_number}
                  </p>
                </div>
                <CopyButton text={latestAllocated.no_plus_number} compact />
              </div>

              <div className="rounded-lg border border-white/[0.08] bg-[#09090b] p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-zinc-500">National</p>
                  <p className="font-mono text-sm text-zinc-100 truncate">
                    {latestAllocated.national_number}
                  </p>
                </div>
                <CopyButton text={latestAllocated.national_number} compact />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Allocated History Card */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/[0.07]">
          <h2 className="text-[15px] sm:text-base font-semibold text-zinc-100">
            Allocated history
          </h2>
          {allocatedHistory.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="text-xs font-medium text-zinc-400 hover:text-red-400 transition-colors"
            >
              Clear all
            </button>
          )}
        </div>

        {allocatedHistory.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-zinc-400">
            No allocated numbers saved yet.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {allocatedHistory.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 hover:bg-white/[0.02] transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-medium text-zinc-100">
                      {item.full_number}
                    </span>
                    <span className="font-mono text-xs text-blue-400">
                      rid:{item.rid}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    {item.country} · {item.operator} · {formatTimeAgo(item.created_at)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <CopyButton text={item.full_number} label="Copy" compact />
                  <CopyButton text={item.no_plus_number} label="No +" compact />
                  <button
                    type="button"
                    onClick={() => onDeleteRecord(item.id)}
                    aria-label="Remove allocated number"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#141418] text-zinc-400 hover:text-red-400 hover:border-red-500/30 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
