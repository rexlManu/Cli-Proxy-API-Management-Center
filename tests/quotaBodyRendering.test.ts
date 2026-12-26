/** What the details of each provider say, as actual markup. */

import { beforeAll, describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '@/i18n';
import { QuotaDetails } from '@/features/quota/components/QuotaDetails';
import { QuotaLimitRow } from '@/features/quota/components/QuotaLimitRow';
import { mergeColumns } from '@/features/quota/view';
import { formatInstantShort } from '@/utils/quota';
import { DAY_MS, HOUR_MS } from '@/utils/time/durations';
import type {
  AntigravityQuotaState,
  ClaudeQuotaState,
  CodexQuotaState,
  KimiQuotaState,
  PluginQuotaState,
} from '@/types';

/**
 * useNow() freezes to module-load time under renderToStaticMarkup (it reads
 * getServerSnapshot), so instants are placed relative to the real clock.
 */
const now = Date.now();

// The i18n fallback is zh-CN; pin English so the countdown assertions read.
beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('QuotaLimitRow', () => {
  const render = (percent: number | null) =>
    renderToStaticMarkup(
      createElement(QuotaLimitRow, { limit: { id: 'weekly', label: 'Weekly', percent } })
    );

  test.each([
    [100, false, '100%'],
    [30, false, '30%'],
    [11, false, '11%'],
    [9.6, true, '10%'],
    [0.4, true, '&lt;1%'],
    [0, true, '0%'],
  ])('draws what is left of %s percent and marks only low limits', (percent, low, text) => {
    const markup = render(percent);
    expect(markup.includes('data-low="true"')).toBe(low);
    expect(markup).toMatch(new RegExp(`data-slot="quota-value"[^>]*>${text}<`));
    expect(markup).toContain(`width:${percent}%`);
    expect(markup).toContain('role="meter" aria-label="Weekly"');
  });

  test('draws an empty track for an unknown value and never claims 0%', () => {
    const markup = render(null);
    expect(markup).toContain('ay-inset');
    expect(markup).toContain('>–<');
    expect(markup).not.toContain('role="meter"');
  });
});

describe('CodexQuotaBody', () => {
  const quota: CodexQuotaState = {
    status: 'success',
    planType: 'pro',
    windows: [
      {
        id: 'primary',
        label: '5-hour limit',
        usedPercent: 38,
        resetLabel: '08-02 18:00',
        resetAtMs: now + 3 * HOUR_MS,
        periodHours: 5,
      },
    ],
    rateLimitResetCredits: [
      {
        id: 'credit-1',
        status: 'available',
        grantedAt: new Date(now - DAY_MS).toISOString(),
        expiresAt: new Date(now + 11 * DAY_MS).toISOString(),
      },
    ],
    rateLimitResetCreditsAvailableCount: 1,
  };

  test.each(['en', 'zh-CN', 'zh-TW', 'ru'])(
    'renders Business Premium as a plain plan in %s',
    async (language) => {
      await i18n.changeLanguage(language);
      try {
        for (const planType of ['self_serve_business_prolite', '  SELF_SERVE_BUSINESS_PROLITE  ']) {
          const markup = renderToStaticMarkup(
            createElement(QuotaDetails, { type: 'codex', quota: { ...quota, planType } })
          );
          expect(markup).toContain('data-tier="standard"');
          expect(markup).not.toContain('self_serve_business_prolite');
        }
      } finally {
        await i18n.changeLanguage('en');
      }
    }
  );

  test.each([
    ['promax', 'Pro 500', 'flagship'],
    ['pro', 'Pro 200', 'premium'],
    ['prolite', 'Pro 100', 'premium'],
    ['team', 'Team', 'standard'],
    ['self_serve_business_usage_based', 'self_serve_business_usage_based', 'standard'],
  ])('preserves the label and badge for %s', (planType, label, tier) => {
    const markup = renderToStaticMarkup(
      createElement(QuotaDetails, { type: 'codex', quota: { ...quota, planType } })
    );
    expect(markup).toMatch(new RegExp(`data-tier="${tier}"[^>]*>${label}<`));
  });

  test.each([
    ['en', 'Credit balance', 'Unlimited'],
    ['zh-CN', 'Credit 余额', '无限额'],
    ['zh-TW', 'Credit 餘額', '無限額'],
    ['ru', 'Остаток кредитов', 'Без ограничений'],
  ])(
    'renders account credits independently of manual resets in %s',
    async (language, label, unlimited) => {
      await i18n.changeLanguage(language);
      try {
        const balance = renderToStaticMarkup(
          createElement(QuotaDetails, { type: 'codex', quota: { ...quota, creditBalance: '0' } })
        );
        expect(balance).toContain(label);
        expect(balance).toMatch(/<dd[^>]*>0<\/dd>/);
        const infinite = renderToStaticMarkup(
          createElement(QuotaDetails, {
            type: 'codex',
            quota: { ...quota, creditBalance: null, creditsUnlimited: true },
          })
        );
        expect(infinite).toContain(label);
        expect(infinite).toContain(unlimited);
        const absent = renderToStaticMarkup(createElement(QuotaDetails, { type: 'codex', quota }));
        expect(absent).not.toContain(label);
      } finally {
        await i18n.changeLanguage('en');
      }
    }
  );

  test('renders a window reset as absolute plus countdown', () => {
    const markup = renderToStaticMarkup(createElement(QuotaDetails, { type: 'codex', quota }));

    expect(markup).toContain('08-02 18:00');
    expect(markup).toMatch(/3 hours/);
  });

  test('renders reset-credit expiry in local time with a countdown', () => {
    const markup = renderToStaticMarkup(createElement(QuotaDetails, { type: 'codex', quota }));

    expect(markup).toContain(formatInstantShort(now + 11 * DAY_MS));
    expect(markup).toMatch(/11 days/);
  });

  test('highlights a credit expiring within the final hour', () => {
    const creditFirst: CodexQuotaState = {
      ...quota,
      windows: [{ ...quota.windows[0], resetAtMs: now + 5 * DAY_MS }],
      rateLimitResetCredits: [
        {
          id: 'credit-1',
          status: 'available',
          grantedAt: new Date(now - DAY_MS).toISOString(),
          expiresAt: new Date(now + 30 * 60_000).toISOString(),
        },
      ],
    };
    const markup = renderToStaticMarkup(
      createElement(QuotaDetails, { type: 'codex', quota: creditFirst })
    );

    expect(markup).toMatch(/<p data-soon="true"/);
    expect(markup.match(/title="Recovers first/g)).toHaveLength(1);
  });

  test('does not emphasize a reset countdown more than one hour away', () => {
    const markup = renderToStaticMarkup(createElement(QuotaDetails, { type: 'codex', quota }));

    expect(markup).not.toContain('data-soon="true"');
  });

  test('emphasizes a reset countdown within the final hour', () => {
    const urgent: CodexQuotaState = {
      ...quota,
      windows: [{ ...quota.windows[0], resetAtMs: now + 30 * 60_000 }],
    };
    const markup = renderToStaticMarkup(
      createElement(QuotaDetails, { type: 'codex', quota: urgent })
    );

    expect(markup).toContain('data-soon="true"');
  });

  test('highlights nothing once every instant is in the past', () => {
    const stale: CodexQuotaState = {
      ...quota,
      windows: [{ ...quota.windows[0], resetAtMs: now - HOUR_MS }],
      rateLimitResetCredits: [],
      rateLimitResetCreditsAvailableCount: null,
    };
    const markup = renderToStaticMarkup(
      createElement(QuotaDetails, { type: 'codex', quota: stale })
    );

    expect(markup).not.toContain('data-soon="true"');
  });

  test('keeps the baked label alone when the store entry predates resetAtMs', () => {
    const stale: CodexQuotaState = {
      ...quota,
      windows: [{ ...quota.windows[0], resetAtMs: undefined, periodHours: undefined }],
      rateLimitResetCredits: [],
      rateLimitResetCreditsAvailableCount: null,
    };
    const markup = renderToStaticMarkup(
      createElement(QuotaDetails, { type: 'codex', quota: stale })
    );

    expect(markup).toContain('08-02 18:00');
    expect(markup).not.toContain('08-02 18:00 ·');
  });
});

describe('KimiQuotaBody', () => {
  test('renders the concrete reset time alongside its countdown', () => {
    const resetAtMs = now + 3 * HOUR_MS;
    const quota: KimiQuotaState = {
      status: 'success',
      rows: [
        {
          id: 'summary',
          label: 'Weekly limit',
          used: 34,
          limit: 100,
          resetHint: '3h',
          resetAtMs,
          periodHours: 168,
        },
      ],
    };
    const markup = renderToStaticMarkup(createElement(QuotaDetails, { type: 'kimi', quota }));

    expect(markup).toContain(formatInstantShort(resetAtMs));
    expect(markup).toMatch(/3 hours/);
    expect(markup).not.toContain('resets in 3h');
  });
});

describe('ClaudeQuotaBody', () => {
  test('pairs each window reset with a countdown', () => {
    const quota: ClaudeQuotaState = {
      status: 'success',
      windows: [
        {
          id: 'five_hour',
          label: '5-hour',
          usedPercent: 12,
          resetLabel: '08-02 17:00',
          resetAtMs: now + 2 * HOUR_MS,
          periodHours: 5,
        },
        {
          id: 'seven_day',
          label: '7-day',
          usedPercent: 60,
          resetLabel: '08-06 04:00',
          resetAtMs: now + 4 * DAY_MS,
          periodHours: 168,
        },
      ],
    };
    const markup = renderToStaticMarkup(createElement(QuotaDetails, { type: 'claude', quota }));

    expect(markup).toContain('08-02 17:00');
    expect(markup).toContain('08-06 04:00');
    expect(markup).toMatch(/2 hours/);
    expect(markup).toMatch(/4 days/);
  });
});

describe('quota group notes', () => {
  const bucket = { id: 'b1', label: 'Daily', remainingFraction: 0.6 };

  test('Antigravity puts "models in this group" behind an InfoTip after the group title', () => {
    const quota: AntigravityQuotaState = {
      status: 'success',
      groups: [
        {
          id: 'g1',
          label: 'Custom group',
          description: 'Models within this group: model-a, model-b',
          buckets: [bucket],
        },
        { id: 'g2', label: 'Bare group', buckets: [{ ...bucket, id: 'b2' }] },
      ],
    };
    const markup = renderToStaticMarkup(
      createElement(QuotaDetails, { type: 'antigravity', quota })
    );
    const note = i18n.t('antigravity_quota.group_models_description', {
      models: 'model-a, model-b',
    });
    // Title, then the InfoTip as its sibling; no visible description line under the title.
    expect(markup).toMatch(/<span>Custom group<\/span><button type="button"[^>]*data-info-tip=""/);
    expect(markup).toContain(
      `aria-label="${i18n.t('common.more_info_about', { label: 'Custom group' })}"`
    );
    expect(markup).toContain(`hidden="">${note}</span>`);
    // A group without a description gets no icon.
    expect(markup.match(/data-info-tip=""/g)).toHaveLength(1);
  });

  test('plugin groups carry their description the same way', () => {
    const quota: PluginQuotaState = {
      status: 'success',
      summary: [],
      groups: [
        { id: 'g1', label: 'Credits', description: 'Shared by every model', buckets: [bucket] },
      ],
    };
    const markup = renderToStaticMarkup(createElement(QuotaDetails, { type: 'plugin', quota }));
    expect(markup).toMatch(/<span>Credits<\/span><button type="button"[^>]*data-info-tip=""/);
    expect(markup).toContain('hidden="">Shared by every model</span>');
  });
});

describe('list columns', () => {
  const column = (id: string) => ({ id, label: id });
  const ids = (accounts: string[][]) =>
    mergeColumns(accounts.map((account) => account.map(column))).map(({ id }) => id);

  test('give every limit one place, whichever account has it', () => {
    expect(
      ids([
        ['5h', 'weekly'],
        ['5h', 'weekly', 'fable'],
      ])
    ).toEqual(['5h', 'weekly', 'fable']);
    expect(ids([['weekly'], ['5h', 'weekly']])).toEqual(['5h', 'weekly']);
    expect(
      ids([
        ['5h', 'weekly'],
        ['5h', 'opus', 'weekly'],
      ])
    ).toEqual(['5h', 'opus', 'weekly']);
    expect(ids([[], ['a'], ['b']])).toEqual(['a', 'b']);
  });
});
