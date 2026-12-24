import { useCallback, useEffect, useMemo, useState } from 'react';
import { authFilesApi } from '@/services/api';
import { useAuthStore, useConfigStore } from '@/stores';
import { useProviderRecentRequests } from '@/components/providers/hooks/useProviderRecentRequests';
import { normalizeRecentRequestUsageEntry } from '@/utils/recentRequests';
import { mergeTrafficSamples, type TrafficSample } from '../trafficBuckets';
import type { Config } from '@/types';
import type { AuthFileItem } from '@/types/authFile';
import { TRAFFIC_BUCKET_MINUTES, type ProviderTraffic, type TrafficWindow } from '../types';

const EMPTY_TRAFFIC: TrafficWindow = {
  buckets: [],
  totalSuccess: 0,
  totalFailure: 0,
  total: 0,
  successRate: null,
  peakTotal: 0,
  peakIndex: -1,
  windowMinutes: 0,
};

/** `api-key-usage` 的键形如 `<baseUrl>|<apiKey>`，取第一个分隔符之后的部分 */
const apiKeyFromCompositeKey = (compositeKey: string): string => {
  const separatorIndex = compositeKey.indexOf('|');
  return separatorIndex < 0 ? '' : compositeKey.slice(separatorIndex + 1).trim();
};

const providerIdOfAuthFile = (file: AuthFileItem): string => {
  const candidate = String(file.type ?? file.provider ?? '')
    .trim()
    .toLowerCase();
  return candidate && candidate !== 'empty' ? candidate : 'unknown';
};

const buildTrafficWindow = (bucketGroups: TrafficSample[]): TrafficWindow => {
  const buckets = mergeTrafficSamples(bucketGroups);
  if (buckets.length === 0) {
    return EMPTY_TRAFFIC;
  }

  let totalSuccess = 0;
  let totalFailure = 0;
  let peakTotal = 0;
  let peakIndex = -1;

  buckets.forEach((bucket, index) => {
    const bucketTotal = bucket.success + bucket.failed;
    totalSuccess += bucket.success;
    totalFailure += bucket.failed;
    if (bucketTotal > peakTotal) {
      peakTotal = bucketTotal;
      peakIndex = index;
    }
  });

  const total = totalSuccess + totalFailure;

  return {
    buckets,
    totalSuccess,
    totalFailure,
    total,
    successRate: total > 0 ? (totalSuccess / total) * 100 : null,
    peakTotal,
    peakIndex,
    windowMinutes: buckets.length * TRAFFIC_BUCKET_MINUTES,
  };
};

export const getProviderKeyCounts = (config: Config) => ({
  gemini: config.geminiApiKeys?.length ?? 0,
  interactions: config.interactionsApiKeys?.length ?? 0,
  codex: config.codexApiKeys?.length ?? 0,
  meta: config.metaApiKeys?.length ?? 0,
  xai: config.xaiApiKeys?.length ?? 0,
  claude: config.claudeApiKeys?.length ?? 0,
  vertex: config.vertexApiKeys?.length ?? 0,
  openai:
    config.openaiCompatibility?.reduce((sum, provider) => sum + provider.apiKeyEntries.length, 0) ??
    0,
});

/**
 * 汇总仪表盘所需的全部数据。
 *
 * 流量数据有两个互不重叠的来源：`api-key-usage`（配置内联的 API Key 凭证）
 * 与 `auth-files`（文件/运行时凭证）。后端对二者的判定条件互斥，但插件提供的
 * 凭证理论上可同时命中，因此这里按 `account_type` + `account` 做一次防御性去重。
 */
export function useDashboardOverview() {
  const connectionStatus = useAuthStore((state) => state.connectionStatus);
  const config = useConfigStore((state) => state.config);
  const fetchConfig = useConfigStore((state) => state.fetchConfig);

  const connected = connectionStatus === 'connected';

  const {
    usageByProvider,
    sampledAt: usageSampledAt,
    refreshRecentRequests,
  } = useProviderRecentRequests({
    enabled: connected,
  });

  const [authSample, setAuthSample] = useState<{ files: AuthFileItem[]; sampledAt: number } | null>(
    null
  );
  const authFiles = authSample?.files ?? null;
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAuthFiles = useCallback(async () => {
    if (!connected) return;
    try {
      const response = await authFilesApi.list();
      setAuthSample({ files: response.files, sampledAt: Date.now() });
      setLoadError(null);
    } catch (error: unknown) {
      // Accounts that were already loaded stay on screen.
      setLoadError(error instanceof Error ? error.message : String(error));
    }
  }, [connected]);

  useEffect(() => {
    if (!connected) return;
    void fetchConfig().catch(() => undefined);
    void loadAuthFiles();
  }, [connected, fetchConfig, loadAuthFiles]);

  const refresh = useCallback(async () => {
    if (!connected) return;
    await Promise.allSettled([fetchConfig(true), loadAuthFiles(), refreshRecentRequests()]);
  }, [connected, fetchConfig, loadAuthFiles, refreshRecentRequests]);

  /** Nothing can answer a request yet: no account and no provider key. */
  const nothingConnected = useMemo(
    () =>
      authFiles?.length === 0 &&
      config !== null &&
      Object.values(getProviderKeyCounts(config)).every((count) => count === 0),
    [authFiles, config]
  );

  const { traffic, providers } = useMemo(() => {
    const samplesByProvider = new Map<string, TrafficSample[]>();
    const apiKeysFromUsage = new Set<string>();

    const addSample = (
      providerId: string,
      buckets: TrafficSample['buckets'],
      sampledAt: number
    ) => {
      if (buckets.length === 0) return;
      const samples = samplesByProvider.get(providerId) ?? [];
      samples.push({ buckets, sampledAt });
      samplesByProvider.set(providerId, samples);
    };

    usageByProvider.forEach((entriesByKey, providerId) => {
      entriesByKey.forEach((entry, compositeKey) => {
        const apiKey = apiKeyFromCompositeKey(compositeKey);
        if (apiKey) apiKeysFromUsage.add(apiKey);
        addSample(providerId, entry.recentRequests, usageSampledAt);
      });
    });

    authSample?.files.forEach((file) => {
      const accountType = String(file.account_type ?? '')
        .trim()
        .toLowerCase();
      const account = String(file.account ?? '').trim();
      // 已经由 api-key-usage 统计过的凭证不再重复计入
      if (accountType === 'api_key' && account && apiKeysFromUsage.has(account)) return;
      addSample(
        providerIdOfAuthFile(file),
        normalizeRecentRequestUsageEntry(file).recentRequests,
        authSample.sampledAt
      );
    });

    const providerRows = [...samplesByProvider]
      .map(([id, samples]): ProviderTraffic => {
        const { total, totalFailure } = buildTrafficWindow(samples);
        return { id, total, failure: totalFailure };
      })
      .filter(({ total }) => total > 0)
      .sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));

    return {
      traffic: buildTrafficWindow([...samplesByProvider.values()].flat()),
      providers: providerRows,
    };
  }, [usageByProvider, usageSampledAt, authSample]);

  return {
    connectionStatus,
    connected,
    nothingConnected,
    traffic,
    providers,
    authFiles,
    loadError,
    refresh,
  };
}
