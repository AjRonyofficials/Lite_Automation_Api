import { useEffect, useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import { CopyButton } from './CopyButton';
import {
  allocateNumber,
  fetchConsoleHits,
  fetchLiveAccess,
  fetchSuccessOtps,
  rangeToRid,
} from '../lib/api';
import type { ConsoleHit, OtpRecord, ServiceAccessItem } from '../types';

interface ApiDocsViewProps {
  apiKeyOverride: string;
  customBaseUrl: string;
  onChangeBaseUrl: (url: string) => void;
  services: ServiceAccessItem[];
  otps: OtpRecord[];
  hits: ConsoleHit[];
}

type PlaygroundEndpoint = 'getnum' | 'liveaccess' | 'success-otp' | 'console';

export function ApiDocsView({
  apiKeyOverride,
  customBaseUrl,
  onChangeBaseUrl,
  services,
  otps,
  hits,
}: ApiDocsViewProps) {
  const defaultOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-app.vercel.app';
  const baseUrl = (customBaseUrl.trim() || defaultOrigin).replace(/\/+$/, '');

  const liveRid = services[0]?.ranges[0]
    ? rangeToRid(services[0].ranges[0])
    : hits[0]?.range
      ? rangeToRid(hits[0].range)
      : '';

  const [selectedEndpoint, setSelectedEndpoint] = useState<PlaygroundEndpoint>('getnum');
  const [ridInput, setRidInput] = useState(liveRid);
  const [running, setRunning] = useState(false);
  const [playgroundOutput, setPlaygroundOutput] = useState<string | null>(null);
  const [playgroundStatus, setPlaygroundStatus] = useState<number | null>(null);

  useEffect(() => {
    if (!ridInput && liveRid) {
      setRidInput(liveRid);
    }
  }, [liveRid, ridInput]);

  const getNumReqSample = JSON.stringify(
    { rid: liveRid || '<active_range_id>' },
    null,
    2
  );

  const getNumResSample = `{
  "meta": { "code": 200, "status": "ok" },
  "data": {
    "full_number": "+...",
    "national_number": "...",
    "no_plus_number": "...",
    "country": "...",
    "operator": "..."
  },
  "message": "number allocated",
  "rid": "${liveRid || '...'}"
}`;

  const liveAccessResSample = JSON.stringify(
    {
      meta: { code: 200, status: 'ok' },
      data: {
        cached: true,
        services: services.slice(0, 1).map((s) => ({
          sid: s.sid,
          ranges: s.ranges.slice(0, 2),
          last_at: s.last_at,
        })),
      },
      message: 'ok',
      rid: 'liveaccess',
    },
    null,
    2
  );

  const successOtpResSample = JSON.stringify(
    {
      meta: { code: 200, status: 'ok' },
      data: {
        cached: false,
        otps: otps.slice(0, 1),
      },
      message: 'ok',
      rid: 'success-otp',
    },
    null,
    2
  );

  const consoleResSample = JSON.stringify(
    {
      meta: { code: 200, status: 'ok' },
      data: {
        cached: false,
        hits: hits.slice(0, 1).map((h) => ({
          range: h.range,
          sid: h.sid,
          message: h.message,
          time: h.time,
        })),
      },
      message: 'ok',
      rid: 'console',
    },
    null,
    2
  );

  const fullDocsText = [
    `ZENEX SMS API Reference`,
    `Base URL: ${baseUrl}`,
    ``,
    `1. Get Number`,
    `POST ${baseUrl}/api/zenex/getnum`,
    `Body: ${getNumReqSample}`,
    ``,
    `2. Access List (Range)`,
    `GET ${baseUrl}/api/zenex/liveaccess`,
    ``,
    `3. Success OTP`,
    `GET ${baseUrl}/api/zenex/success-otp`,
    ``,
    `4. Console`,
    `GET ${baseUrl}/api/zenex/console`,
  ].join('\n');

  const handleRunPlayground = async () => {
    setRunning(true);
    try {
      let result;
      if (selectedEndpoint === 'getnum') {
        result = await allocateNumber({
          rid: ridInput.trim() || liveRid,
          apiKeyOverride,
        });
      } else if (selectedEndpoint === 'liveaccess') {
        result = await fetchLiveAccess({ apiKeyOverride });
      } else if (selectedEndpoint === 'success-otp') {
        result = await fetchSuccessOtps({ apiKeyOverride });
      } else {
        result = await fetchConsoleHits({ apiKeyOverride });
      }
      setPlaygroundStatus(result.meta?.code ?? 200);
      setPlaygroundOutput(JSON.stringify(result, null, 2));
    } catch (error) {
      setPlaygroundStatus(500);
      setPlaygroundOutput(
        JSON.stringify(
          {
            meta: { code: 500, status: 'error' },
            message: error instanceof Error ? error.message : 'Request failed',
          },
          null,
          2
        )
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Base URL Card */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs sm:text-sm text-zinc-400">Base URL</p>
          {customBaseUrl.trim() && (
            <button
              type="button"
              onClick={() => onChangeBaseUrl('')}
              className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              Reset to current origin
            </button>
          )}
        </div>
        <input
          type="url"
          value={customBaseUrl}
          onChange={(e) => onChangeBaseUrl(e.target.value)}
          placeholder={defaultOrigin}
          className="w-full rounded-lg border border-white/[0.09] bg-[#09090b] px-3.5 py-2.5 font-mono text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none"
        />
        <CopyButton text={fullDocsText} label="Copy All" className="w-full py-2.5" />
      </section>

      {/* Interactive Playground Card */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 space-y-4">
        <h2 className="text-[15px] sm:text-base font-semibold text-zinc-100">Playground</h2>

        <div className="flex flex-col items-start gap-2">
          {(
            [
              { id: 'getnum', label: 'POST /api/zenex/getnum' },
              { id: 'liveaccess', label: 'GET /api/zenex/liveaccess' },
              { id: 'success-otp', label: 'GET /api/zenex/success-otp' },
              { id: 'console', label: 'GET /api/zenex/console' },
            ] as const
          ).map((item) => {
            const active = selectedEndpoint === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedEndpoint(item.id)}
                className={`px-3.5 py-2 rounded-lg border font-mono text-xs sm:text-sm transition-colors text-left ${
                  active
                    ? 'border-blue-500/70 bg-blue-600/15 text-blue-400'
                    : 'border-white/[0.1] bg-[#141418] text-zinc-300 hover:bg-white/[0.06]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {selectedEndpoint === 'getnum' && (
          <input
            type="text"
            value={ridInput}
            onChange={(e) => setRidInput(e.target.value)}
            placeholder={liveRid || 'Enter rid'}
            className="w-full rounded-lg border border-white/[0.1] bg-[#09090b] px-3.5 py-2.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none"
          />
        )}

        <button
          type="button"
          onClick={handleRunPlayground}
          disabled={running}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
        >
          {running ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Running...</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              <span>Run</span>
            </>
          )}
        </button>

        {playgroundOutput && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-400 font-mono">
                Status:{' '}
                <span
                  className={
                    playgroundStatus && playgroundStatus < 300
                      ? 'text-emerald-400'
                      : 'text-red-400'
                  }
                >
                  {playgroundStatus}
                </span>
              </span>
              <CopyButton text={playgroundOutput} label="Copy JSON" compact />
            </div>
            <pre className="rounded-lg border border-white/[0.08] bg-[#09090b] p-3.5 font-mono text-xs text-zinc-200 overflow-x-auto max-h-80">
              {playgroundOutput}
            </pre>
          </div>
        )}
      </section>

      {/* Endpoint 1: Get Number */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm sm:text-base font-semibold text-zinc-100">Get Number</h3>
            <span className="font-mono text-xs font-semibold text-blue-400">POST</span>
          </div>
          <CopyButton text={`${baseUrl}/api/zenex/getnum`} label="Copy URL" compact />
        </div>

        <p className="font-mono text-xs sm:text-sm text-zinc-200 break-all">
          {baseUrl}/api/zenex/getnum
        </p>
        <p className="text-xs sm:text-sm text-zinc-400">
          Send rid (range digits without XXX) in JSON body to allocate one number.
        </p>

        <div className="space-y-1.5">
          <p className="text-xs text-zinc-400">Request</p>
          <pre className="rounded-lg border border-white/[0.08] bg-[#09090b] p-3.5 font-mono text-xs text-zinc-200 overflow-x-auto">
            {getNumReqSample}
          </pre>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs text-zinc-400">Response</p>
          <pre className="rounded-lg border border-white/[0.08] bg-[#09090b] p-3.5 font-mono text-xs text-zinc-200 overflow-x-auto">
            {getNumResSample}
          </pre>
        </div>
      </section>

      {/* Endpoint 2: Access List */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm sm:text-base font-semibold text-zinc-100">
              Access List (Range)
            </h3>
            <span className="font-mono text-xs font-semibold text-blue-400">GET</span>
          </div>
          <CopyButton text={`${baseUrl}/api/zenex/liveaccess`} label="Copy URL" compact />
        </div>

        <p className="font-mono text-xs sm:text-sm text-zinc-200 break-all">
          {baseUrl}/api/zenex/liveaccess
        </p>
        <p className="text-xs sm:text-sm text-zinc-400">
          Fetch active services (sid) and their live ranges array.
        </p>

        <div className="space-y-1.5">
          <p className="text-xs text-zinc-400">Response</p>
          <pre className="rounded-lg border border-white/[0.08] bg-[#09090b] p-3.5 font-mono text-xs text-zinc-200 overflow-x-auto">
            {liveAccessResSample}
          </pre>
        </div>
      </section>

      {/* Endpoint 3: Success OTP */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm sm:text-base font-semibold text-zinc-100">Success OTP</h3>
            <span className="font-mono text-xs font-semibold text-blue-400">GET</span>
          </div>
          <CopyButton text={`${baseUrl}/api/zenex/success-otp`} label="Copy URL" compact />
        </div>

        <p className="font-mono text-xs sm:text-sm text-zinc-200 break-all">
          {baseUrl}/api/zenex/success-otp
        </p>
        <p className="text-xs sm:text-sm text-zinc-400">
          Fetch your last 50 received OTPs (number, message, time, otp_id).
        </p>

        <div className="space-y-1.5">
          <p className="text-xs text-zinc-400">Response</p>
          <pre className="rounded-lg border border-white/[0.08] bg-[#09090b] p-3.5 font-mono text-xs text-zinc-200 overflow-x-auto">
            {successOtpResSample}
          </pre>
        </div>
      </section>

      {/* Endpoint 4: Console */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm sm:text-base font-semibold text-zinc-100">Console</h3>
            <span className="font-mono text-xs font-semibold text-blue-400">GET</span>
          </div>
          <CopyButton text={`${baseUrl}/api/zenex/console`} label="Copy URL" compact />
        </div>

        <p className="font-mono text-xs sm:text-sm text-zinc-200 break-all">
          {baseUrl}/api/zenex/console
        </p>
        <p className="text-xs sm:text-sm text-zinc-400">
          Fetch live global hits from the last 15 minutes (range, sid, message, time).
        </p>

        <div className="space-y-1.5">
          <p className="text-xs text-zinc-400">Response</p>
          <pre className="rounded-lg border border-white/[0.08] bg-[#09090b] p-3.5 font-mono text-xs text-zinc-200 overflow-x-auto">
            {consoleResSample}
          </pre>
        </div>
      </section>

      {/* HTTP Status Codes */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0e0e12] p-4 sm:p-5 space-y-3">
        <h3 className="text-sm sm:text-base font-semibold text-zinc-100">HTTP Status Codes</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
          <div className="rounded-lg border border-white/[0.08] bg-[#09090b] px-3.5 py-2.5 flex items-center gap-3">
            <span className="font-mono font-semibold text-emerald-400">200</span>
            <span className="text-zinc-300">OK - Operation Successful</span>
          </div>
          <div className="rounded-lg border border-white/[0.08] bg-[#09090b] px-3.5 py-2.5 flex items-center gap-3">
            <span className="font-mono font-semibold text-amber-400">400</span>
            <span className="text-zinc-300">Malformed Syntax / Validation Fail</span>
          </div>
          <div className="rounded-lg border border-white/[0.08] bg-[#09090b] px-3.5 py-2.5 flex items-center gap-3">
            <span className="font-mono font-semibold text-red-400">401</span>
            <span className="text-zinc-300">Invalid Key / Auth Rejected</span>
          </div>
          <div className="rounded-lg border border-white/[0.08] bg-[#09090b] px-3.5 py-2.5 flex items-center gap-3">
            <span className="font-mono font-semibold text-red-400">429</span>
            <span className="text-zinc-300">Rate Limited / Firewall Active</span>
          </div>
        </div>
      </section>
    </div>
  );
}
