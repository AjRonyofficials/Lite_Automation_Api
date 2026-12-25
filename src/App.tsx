import { useCallback, useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { GetNumberView } from './components/GetNumberView';
import { ConsoleView } from './components/ConsoleView';
import { SuccessOtpView } from './components/SuccessOtpView';
import { AccessListView } from './components/AccessListView';
import { ApiDocsView } from './components/ApiDocsView';
import { TweaksView } from './components/TweaksView';
import {
  allocateNumber,
  fetchConsoleHits,
  fetchLiveAccess,
  fetchServerStatus,
  fetchSuccessOtps,
  loadAllocatedHistory,
  loadTweaks,
  saveAllocatedHistory,
  saveTweaks,
} from './lib/api';
import type {
  AllocatedNumberRecord,
  ConsoleHit,
  NavPage,
  OtpRecord,
  ServiceAccessItem,
  TweaksConfig,
} from './types';

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [tweaks, setTweaks] = useState<TweaksConfig>(() => loadTweaks());
  const [allocatedHistory, setAllocatedHistory] = useState<AllocatedNumberRecord[]>(() =>
    loadAllocatedHistory()
  );
  const [serverKeyConfigured, setServerKeyConfigured] = useState<boolean>(true);

  const [services, setServices] = useState<ServiceAccessItem[]>([]);
  const [servicesCached, setServicesCached] = useState<boolean>(true);
  const [otps, setOtps] = useState<OtpRecord[]>([]);
  const [hits, setHits] = useState<ConsoleHit[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [allocating, setAllocating] = useState<boolean>(false);
  const [allocateError, setAllocateError] = useState<string | null>(null);
  const [prefillRid, setPrefillRid] = useState<string>('');
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(
    tweaks.autoRefreshSeconds > 0
  );

  const loadAllData = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      try {
        const [statusRes, accessRes, otpRes, consoleRes] = await Promise.all([
          fetchServerStatus(),
          fetchLiveAccess({
            apiKeyOverride: tweaks.apiKeyOverride,
            refresh: forceRefresh,
          }),
          fetchSuccessOtps({ apiKeyOverride: tweaks.apiKeyOverride }),
          fetchConsoleHits({
            apiKeyOverride: tweaks.apiKeyOverride,
            refresh: forceRefresh,
          }),
        ]);

        setServerKeyConfigured(statusRes.serverKeyConfigured);

        if (accessRes.meta?.code === 200 && accessRes.data) {
          setServices(accessRes.data.services);
          setServicesCached(accessRes.data.cached);
        }
        if (otpRes.meta?.code === 200 && otpRes.data) {
          setOtps(otpRes.data.otps);
        }
        if (consoleRes.meta?.code === 200 && consoleRes.data) {
          setHits(consoleRes.data.hits);
        }

        const firstError = [accessRes, otpRes, consoleRes].find(
          (r) => r.meta?.code !== 200
        );
        if (firstError) {
          setApiError(firstError.message || 'Failed to reach Zenex API.');
        } else {
          setApiError(null);
        }
      } catch (err) {
        setApiError(err instanceof Error ? err.message : 'Network error.');
      } finally {
        setLoading(false);
      }
    },
    [tweaks.apiKeyOverride]
  );

  const refreshLiveFeeds = useCallback(async () => {
    try {
      const [otpRes, consoleRes] = await Promise.all([
        fetchSuccessOtps({ apiKeyOverride: tweaks.apiKeyOverride }),
        fetchConsoleHits({ apiKeyOverride: tweaks.apiKeyOverride }),
      ]);
      if (otpRes.meta?.code === 200 && otpRes.data) {
        setOtps(otpRes.data.otps);
      }
      if (consoleRes.meta?.code === 200 && consoleRes.data) {
        setHits(consoleRes.data.hits);
      }
    } catch {
      // Keep existing feeds on transient polling errors
    }
  }, [tweaks.apiKeyOverride]);

  useEffect(() => {
    loadAllData(false);
  }, [loadAllData]);

  useEffect(() => {
    if (!autoRefreshEnabled || tweaks.autoRefreshSeconds === 0) return;
    const shouldPoll =
      activePage === 'dashboard' ||
      activePage === 'console' ||
      activePage === 'success-otp';
    if (!shouldPoll) return;

    const timer = window.setInterval(() => {
      refreshLiveFeeds();
    }, tweaks.autoRefreshSeconds * 1000);

    return () => window.clearInterval(timer);
  }, [activePage, autoRefreshEnabled, tweaks.autoRefreshSeconds, refreshLiveFeeds]);

  const handleSaveTweaks = (next: TweaksConfig) => {
    setTweaks(next);
    saveTweaks(next);
    setAutoRefreshEnabled(next.autoRefreshSeconds > 0);
  };

  const handleAllocate = async (
    rid: string,
    opts?: { isNational?: boolean; removePlus?: boolean }
  ): Promise<AllocatedNumberRecord | null> => {
    setAllocating(true);
    setAllocateError(null);
    try {
      const res = await allocateNumber({
        rid,
        isNational: opts?.isNational ?? tweaks.isNationalDefault,
        removePlus: opts?.removePlus ?? tweaks.removePlusDefault,
        apiKeyOverride: tweaks.apiKeyOverride,
      });

      if (res.meta?.code !== 200 || !res.data) {
        setAllocateError(res.message || 'Unable to allocate number.');
        return null;
      }

      const record: AllocatedNumberRecord = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        rid: res.rid || rid,
        full_number: res.data.full_number,
        national_number: res.data.national_number,
        no_plus_number: res.data.no_plus_number,
        country: res.data.country,
        operator: res.data.operator,
        iso: res.data.iso,
        created_at: Date.now(),
      };

      setAllocatedHistory((prev) => {
        const next = [record, ...prev];
        saveAllocatedHistory(next);
        return next;
      });
      return record;
    } catch (err) {
      setAllocateError(err instanceof Error ? err.message : 'Request failed.');
      return null;
    } finally {
      setAllocating(false);
    }
  };

  const handleDeleteRecord = (id: string) => {
    setAllocatedHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveAllocatedHistory(next);
      return next;
    });
  };

  const handleClearHistory = () => {
    setAllocatedHistory([]);
    saveAllocatedHistory([]);
  };

  const handlePickRange = (rid: string) => {
    setPrefillRid(rid);
    setAllocateError(null);
    setActivePage('get-number');
  };

  return (
    <Layout
      activePage={activePage}
      onNavigate={(page) => {
        setAllocateError(null);
        setActivePage(page);
      }}
      mobileOpen={mobileOpen}
      setMobileOpen={setMobileOpen}
    >
      {apiError && activePage !== 'tweaks' && activePage !== 'api-docs' && (
        <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-200">
            <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
            <span>{apiError}</span>
          </div>
          {!serverKeyConfigured && !tweaks.apiKeyOverride && (
            <button
              type="button"
              onClick={() => setActivePage('tweaks')}
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 transition-colors whitespace-nowrap"
            >
              Add API Key in Tweaks
            </button>
          )}
        </div>
      )}

      {activePage === 'dashboard' && (
        <DashboardView
          services={services}
          otps={otps}
          hits={hits}
          allocatedHistory={allocatedHistory}
          loading={loading}
          maskNumbers={tweaks.maskNumbers}
          onRefreshAll={() => loadAllData(true)}
          onAllocate={(rid) => handleAllocate(rid)}
          onNavigate={setActivePage}
          allocateError={allocateError}
          allocating={allocating}
        />
      )}

      {activePage === 'get-number' && (
        <GetNumberView
          prefillRid={prefillRid}
          services={services}
          allocatedHistory={allocatedHistory}
          onAllocate={handleAllocate}
          onDeleteRecord={handleDeleteRecord}
          onClearHistory={handleClearHistory}
          allocating={allocating}
          allocateError={allocateError}
          isNationalDefault={tweaks.isNationalDefault}
          removePlusDefault={tweaks.removePlusDefault}
        />
      )}

      {activePage === 'console' && (
        <ConsoleView
          hits={hits}
          loading={loading}
          autoRefreshSeconds={tweaks.autoRefreshSeconds}
          autoRefreshEnabled={autoRefreshEnabled}
          onToggleAutoRefresh={() => setAutoRefreshEnabled((prev) => !prev)}
          onRefresh={() => loadAllData(true)}
          onPickRange={handlePickRange}
        />
      )}

      {activePage === 'success-otp' && (
        <SuccessOtpView
          otps={otps}
          loading={loading}
          maskNumbers={tweaks.maskNumbers}
          autoRefreshSeconds={tweaks.autoRefreshSeconds}
          autoRefreshEnabled={autoRefreshEnabled}
          onToggleAutoRefresh={() => setAutoRefreshEnabled((prev) => !prev)}
          onRefresh={() => loadAllData(true)}
        />
      )}

      {activePage === 'access-list' && (
        <AccessListView
          services={services}
          cached={servicesCached}
          loading={loading}
          onRefresh={() => loadAllData(true)}
          onPickRange={handlePickRange}
        />
      )}

      {activePage === 'api-docs' && (
        <ApiDocsView
          apiKeyOverride={tweaks.apiKeyOverride}
          customBaseUrl={tweaks.customBaseUrl}
          onChangeBaseUrl={(customBaseUrl) =>
            handleSaveTweaks({ ...tweaks, customBaseUrl })
          }
          services={services}
          otps={otps}
          hits={hits}
        />
      )}

      {activePage === 'tweaks' && (
        <TweaksView
          tweaks={tweaks}
          serverKeyConfigured={serverKeyConfigured}
          allocatedCount={allocatedHistory.length}
          onSaveTweaks={handleSaveTweaks}
          onClearHistory={handleClearHistory}
        />
      )}
    </Layout>
  );
}
