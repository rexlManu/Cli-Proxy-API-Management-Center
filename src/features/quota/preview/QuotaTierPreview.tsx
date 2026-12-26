/**
 * DEV-ONLY preview: rows and cards of several providers with mocked data.
 *
 * Registered in App.tsx only when `import.meta.env.DEV` is true, outside the
 * auth guard, so it can be opened without a backend or real accounts:
 *   http://localhost:5173/#/__preview/quota-tiers
 * Renders the real QuotaCard with mocked quota states. Copy is intentionally
 * not localized — this page never ships.
 */

import { useState } from 'react';
import { useThemeStore } from '@/stores';
import type {
  AntigravityQuotaState,
  AuthFileItem,
  ClaudeQuotaState,
  CodexQuotaState,
  CodexQuotaWindow,
  KimiQuotaState,
  XaiBillingSummary,
  XaiQuotaState,
} from '@/types';
import { HOUR_MS, DAY_MS } from '@/utils/time/durations';
import { SegmentedControl } from '@/components/ayane/toggle-group';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { QuotaCard } from '../components/QuotaCard';
import { QuotaProviderList } from '../components/QuotaList';
import { QuotaRow } from '../components/QuotaRow';
import { QUOTA_TAB_ORDER } from '../constants';
import type { QuotaFileEntry } from '../logic';
import type { QuotaCardState } from '../providers';

interface MockAccount {
  entry: QuotaFileEntry;
  quota: QuotaCardState;
}

const THEMES = [
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '暗色' },
] as const;

const SIMULATED_REFRESH_MS = 1200;

const file = (name: string, type: string, extra: Partial<AuthFileItem> = {}): AuthFileItem => ({
  name,
  type,
  provider: type,
  ...extra,
});

const codexWindow = (
  id: string,
  label: string,
  usedPercent: number,
  resetInMs: number,
  periodHours: number
): CodexQuotaWindow => ({
  id,
  label,
  usedPercent,
  resetLabel: '',
  resetAtMs: Date.now() + resetInMs,
  periodHours,
});

const codexQuota = (planType: string, used: [number, number], soon = false): CodexQuotaState => ({
  status: 'success',
  planType,
  subscriptionActiveUntil: new Date(Date.now() + 26 * DAY_MS).toISOString(),
  windows: [
    codexWindow('primary', '5 小时', used[0], soon ? 0.4 * HOUR_MS : 3 * HOUR_MS, 5),
    codexWindow('secondary', '每周', used[1], 4 * DAY_MS, 168),
  ],
  rateLimitResetCreditsAvailableCount: soon ? 2 : 0,
  rateLimitResetCredits: soon
    ? [0.5, 6].map((days, index) => ({
        id: `credit-${index}`,
        status: 'available',
        grantedAt: '',
        expiresAt: new Date(Date.now() + days * DAY_MS).toISOString(),
      }))
    : [],
});

const xaiBilling = (
  planLabel: string,
  planTier: XaiBillingSummary['planTier'],
  usedPercent: number,
  limitCents = 150_000
): XaiBillingSummary => ({
  mode: 'billing',
  periodType: 'monthly',
  usagePercent: null,
  productUsage: [],
  monthlyLimitCents: limitCents,
  usedCents: limitCents * (usedPercent / 100),
  includedUsedCents: limitCents * (usedPercent / 100),
  onDemandCapCents: null,
  onDemandUsedCents: null,
  onDemandUsedPercent: null,
  usedPercent,
  planLabel,
  planTier,
  billingPeriodEnd: new Date(Date.now() + 6 * DAY_MS).toISOString(),
});

const antigravityQuota = (plan: string, remaining: [number, number]): AntigravityQuotaState => ({
  status: 'success',
  subscription: { plan, tierName: null, tierId: null },
  groups: [
    {
      id: 'gemini',
      label: 'Gemini 3 Pro',
      buckets: [
        {
          id: 'gemini',
          label: 'Gemini 3 Pro',
          remainingFraction: remaining[0],
          resetTime: new Date(Date.now() + 6 * HOUR_MS).toISOString(),
        },
      ],
    },
    {
      id: 'claude',
      label: 'Claude Sonnet',
      buckets: [
        {
          id: 'claude',
          label: 'Claude Sonnet',
          remainingFraction: remaining[1],
          resetTime: new Date(Date.now() + 6 * HOUR_MS).toISOString(),
        },
      ],
    },
  ],
});

const claudeQuota = (
  planType: string,
  used: [number, number],
  fable = false
): ClaudeQuotaState => ({
  status: 'success',
  planType,
  observedAt: new Date().toISOString(),
  windows: [
    {
      id: 'five-hour',
      label: '5 小时',
      usedPercent: used[0],
      resetLabel: '',
      resetAtMs: Date.now() + 2 * HOUR_MS,
      periodHours: 5,
    },
    {
      id: 'seven-day',
      label: '每周 · 全部模型',
      usedPercent: used[1],
      resetLabel: '',
      resetAtMs: Date.now() + 3 * DAY_MS,
      periodHours: 168,
    },
    ...(fable
      ? [
          {
            id: 'seven-day-fable',
            label: '每周 · Fable',
            usedPercent: 0,
            resetLabel: '',
            resetAtMs: Date.now() + 3 * DAY_MS,
            periodHours: 168,
          },
        ]
      : []),
  ],
});

const buildAccounts = (): MockAccount[] => [
  ...['Allegro', 'Allegretto', 'Moderato', 'Andante'].map((planName): MockAccount => ({
    entry: { type: 'kimi', file: file(`kimi-${planName.toLowerCase()}.json`, 'kimi') },
    quota: {
      status: 'success',
      planName,
      rows: [
        {
          id: 'five-hour',
          labelKey: 'kimi_quota.limit_window',
          labelParams: { duration: '5h' },
          used: 25,
          limit: 100,
          resetAtMs: Date.now() + 2 * HOUR_MS,
          periodHours: 5,
        },
      ],
    } as KimiQuotaState,
  })),
  {
    entry: { type: 'codex', file: file('codex-pro500.json', 'codex') },
    quota: codexQuota('promax', [6, 21]),
  },
  {
    entry: { type: 'claude', file: file('claude-max20.json', 'claude') },
    quota: claudeQuota('plan_max20', [36, 72], true),
  },
  {
    entry: { type: 'xai', file: file('grok-heavy.json', 'xai') },
    quota: {
      status: 'success',
      billing: xaiBilling('SuperGrok Heavy', 'elite', 43),
    } as XaiQuotaState,
  },
  {
    entry: { type: 'antigravity', file: file('antigravity-ultra.json', 'antigravity') },
    quota: antigravityQuota('ultra', [0.91, 0.27]),
  },
  {
    entry: { type: 'codex', file: file('codex-pro200.json', 'codex') },
    quota: codexQuota('pro', [18, 54]),
  },
  {
    entry: { type: 'xai', file: file('grok-supergrok.json', 'xai') },
    quota: {
      status: 'success',
      billing: xaiBilling('SuperGrok', 'premium', 61, 15_000),
    } as XaiQuotaState,
  },
  {
    entry: { type: 'codex', file: file('codex-pro100.json', 'codex') },
    quota: codexQuota('prolite', [82, 48], true),
  },
  {
    entry: { type: 'claude', file: file('claude-max5.json', 'claude') },
    quota: claudeQuota('plan_max5', [12, 94]),
  },
  {
    entry: { type: 'antigravity', file: file('antigravity-ultra-lite.json', 'antigravity') },
    quota: antigravityQuota('ultra-lite', [0.64, 0.12]),
  },
  {
    entry: { type: 'codex', file: file('codex-plus.json', 'codex') },
    quota: codexQuota('plus', [0, 29]),
  },
  {
    entry: { type: 'codex', file: file('codex-business.json', 'codex') },
    quota: codexQuota('self_serve_business_prolite', [40, 33]),
  },
  {
    entry: { type: 'codex', file: file('codex-team.json', 'codex') },
    quota: { status: 'error', windows: [], error: 'HTTP 401' } as CodexQuotaState,
  },
  {
    // Idle card: no plan styling until quota data arrives.
    entry: {
      type: 'codex',
      file: file('codex-pro500-idle.json', 'codex', { plan_type: 'promax' }),
    },
    quota: { status: 'idle', windows: [] } as CodexQuotaState,
  },
];

const VIEWS = [
  { value: 'list', label: 'List' },
  { value: 'cards', label: 'Cards' },
  { value: 'glance', label: 'Compact' },
] as const;

export function QuotaTierPreview() {
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const [accounts] = useState(buildAccounts);
  const [view, setView] = useState<(typeof VIEWS)[number]['value']>('list');
  const [refreshing, setRefreshing] = useState(false);

  const simulateRefresh = () => {
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), SIMULATED_REFRESH_MS);
  };
  const find = (entry: QuotaFileEntry) => accounts.find((account) => account.entry === entry);
  const accountProps = (entry: QuotaFileEntry) => {
    const quota = find(entry)?.quota;
    return {
      entry,
      quota: refreshing && quota?.status === 'success' ? ({ status: 'loading' } as const) : quota,
      shown: quota,
      canRefresh: true,
      resetting: false,
      onRefresh: simulateRefresh,
      onReset: () => undefined,
    };
  };
  const entries = accounts.map(({ entry }) => entry);

  return (
    <div className="mx-auto flex max-w-[1140px] flex-col gap-panels p-4">
      <PageHeader
        title="额度卡片档位"
        meta="开发环境预览，模拟数据。"
        actions={
          <>
            <SegmentedControl options={VIEWS} value={view} onValueChange={setView} />
            <SegmentedControl
              options={THEMES}
              value={theme === 'light' ? 'light' : 'dark'}
              onValueChange={setTheme}
            />
            <Button onClick={simulateRefresh} disabled={refreshing}>
              模拟刷新
            </Button>
          </>
        }
      />
      {view === 'list' ? (
        QUOTA_TAB_ORDER.filter((type) => entries.some((entry) => entry.type === type)).map(
          (provider) => (
            <QuotaProviderList
              key={provider}
              provider={provider}
              entries={entries.filter(({ type }) => type === provider)}
              allEntries={entries}
              quotaFor={(entry) => find(entry)?.quota}
              renderRow={(entry, layout) => (
                <QuotaRow key={entry.file.name} layout={layout} {...accountProps(entry)} />
              )}
            />
          )
        )
      ) : (
        <div className="grid gap-panels md:grid-cols-3">
          {entries.map((entry) => (
            <QuotaCard
              key={entry.file.name}
              {...accountProps(entry)}
              glance={view === 'glance' || undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
