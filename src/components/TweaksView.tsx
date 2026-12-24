import { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Trash2 } from 'lucide-react';
import type { TweaksConfig } from '../types';

interface TweaksViewProps {
  tweaks: TweaksConfig;
  serverKeyConfigured: boolean;
  allocatedCount: number;
  onSaveTweaks: (next: TweaksConfig) => void;
  onClearHistory: () => void;
}

export function TweaksView({
  tweaks,
  serverKeyConfigured,
  allocatedCount,
  onSaveTweaks,
  onClearHistory,
}: TweaksViewProps) {
  const [keyInput, setKeyInput] = useState(tweaks.apiKeyOverride);
  const [showKey, setShowKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveTweaks({
      ...tweaks,
      apiKeyOverride: keyInput.trim(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleClearKey = () => {
    setKeyInput('');
    onSaveTweaks({
      ...tweaks,
      apiKeyOverride: '',
    });
  };

  return (
    <div className="space-y-5">
      {/* Zenex API Authentication */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-blue-400" />
            <h2 className="text-[15px] sm:text-base font-semibold text-zinc-100">
              Zenex API Key
            </h2>
          </div>
          <span
            className={`text-xs font-medium ${
              serverKeyConfigured || tweaks.apiKeyOverride
                ? 'text-emerald-400'
                : 'text-amber-400'
            }`}
          >
            {serverKeyConfigured
              ? 'Server ZENEX_API_KEY active'
              : tweaks.apiKeyOverride
                ? 'Browser override active'
                : 'No API key configured'}
          </span>
        </div>

        <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
          Set <code className="text-zinc-200">ZENEX_API_KEY</code> in your Vercel Environment
          Variables for server-side security, or enter your key below to authenticate requests
          directly from this browser session.
        </p>

        <form onSubmit={handleSaveKey} className="space-y-3">
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="ZNX_..."
              className="w-full rounded-lg border border-white/[0.1] bg-[#09090b] pl-3.5 pr-10 py-2.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-zinc-400 hover:text-zinc-200"
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
            >
              Save API Key
            </button>
            {tweaks.apiKeyOverride && (
              <button
                type="button"
                onClick={handleClearKey}
                className="inline-flex items-center justify-center rounded-lg border border-white/[0.1] bg-[#141418] px-3.5 py-2 text-xs sm:text-sm font-medium text-zinc-300 hover:bg-white/[0.06] transition-colors"
              >
                Clear override
              </button>
            )}
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Saved
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Public API Base URL */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] sm:text-base font-semibold text-zinc-100">
            API Base URL
          </h2>
          {tweaks.customBaseUrl && (
            <button
              type="button"
              onClick={() => onSaveTweaks({ ...tweaks, customBaseUrl: '' })}
              className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              Use current origin
            </button>
          )}
        </div>
        <p className="text-xs sm:text-sm text-zinc-400">
          Customize the Base URL displayed in API Docs (for example your Vercel production
          domain). Leave blank to use the active host automatically.
        </p>
        <input
          type="url"
          value={tweaks.customBaseUrl}
          onChange={(e) => onSaveTweaks({ ...tweaks, customBaseUrl: e.target.value })}
          placeholder={
            typeof window !== 'undefined'
              ? window.location.origin
              : 'https://your-app.vercel.app'
          }
          className="w-full rounded-lg border border-white/[0.1] bg-[#09090b] px-3.5 py-2.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none"
        />
      </section>

      {/* Polling & Formatting Preferences */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 space-y-5">
        <h2 className="text-[15px] sm:text-base font-semibold text-zinc-100">
          Workspace Preferences
        </h2>

        <div className="space-y-2">
          <p className="text-xs sm:text-sm text-zinc-300">Auto-refresh interval</p>
          <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-lg bg-[#09090b] border border-white/[0.08]">
            {(
              [
                { value: 2, label: '2s' },
                { value: 5, label: '5s' },
                { value: 10, label: '10s' },
                { value: 0, label: 'Off' },
              ] as const
            ).map((opt) => {
              const active = tweaks.autoRefreshSeconds === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    onSaveTweaks({ ...tweaks, autoRefreshSeconds: opt.value })
                  }
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-white/[0.06] border-t border-white/[0.07]">
          <label className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-zinc-200">Mask phone numbers</p>
              <p className="text-xs text-zinc-400">
                Hide middle digits in Dashboard and Success OTP lists
              </p>
            </div>
            <input
              type="checkbox"
              checked={tweaks.maskNumbers}
              onChange={(e) =>
                onSaveTweaks({ ...tweaks, maskNumbers: e.target.checked })
              }
              className="h-4 w-4 rounded border-white/20 bg-[#09090b] text-blue-600 focus:ring-blue-500"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-zinc-200">
                Default to national format
              </p>
              <p className="text-xs text-zinc-400">
                Pre-select is_national when requesting numbers
              </p>
            </div>
            <input
              type="checkbox"
              checked={tweaks.isNationalDefault}
              onChange={(e) =>
                onSaveTweaks({ ...tweaks, isNationalDefault: e.target.checked })
              }
              className="h-4 w-4 rounded border-white/20 bg-[#09090b] text-blue-600 focus:ring-blue-500"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-zinc-200">
                Remove + prefix by default
              </p>
              <p className="text-xs text-zinc-400">
                Pre-select remove_plus when allocating numbers
              </p>
            </div>
            <input
              type="checkbox"
              checked={tweaks.removePlusDefault}
              onChange={(e) =>
                onSaveTweaks({ ...tweaks, removePlusDefault: e.target.checked })
              }
              className="h-4 w-4 rounded border-white/20 bg-[#09090b] text-blue-600 focus:ring-blue-500"
            />
          </label>
        </div>
      </section>

      {/* Local History Management */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm sm:text-base font-semibold text-zinc-100">
            Local Allocated History
          </h2>
          <p className="text-xs text-zinc-400 tabular-nums">
            {allocatedCount} allocated {allocatedCount === 1 ? 'number' : 'numbers'} stored locally
          </p>
        </div>

        <button
          type="button"
          onClick={onClearHistory}
          disabled={allocatedCount === 0}
          className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs sm:text-sm font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Trash2 className="h-4 w-4" />
          <span>Clear history</span>
        </button>
      </section>
    </div>
  );
}
