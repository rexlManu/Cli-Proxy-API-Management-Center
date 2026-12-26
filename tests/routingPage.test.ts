import { afterAll, afterEach, describe, expect, mock, spyOn, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '../src/i18n/index';
import { authFilesApi } from '../src/services/api/authFiles';
import { apiClient } from '../src/services/api/client';
import { buildRoutingBoard, routingApi } from '../src/services/api/routing';
import {
  buildRoutingPlan,
  draftFromBoard,
  moveMember,
  resolveRoute,
} from '../src/features/routing/logic';
import { TierList } from '../src/features/routing/components/TierList';
import { PolicyPanel } from '../src/features/routing/components/PolicyPanel';
import type { AuthFileItem } from '../src/types/authFile';

const RAW = {
  routing: { strategy: 'round-robin' },
  'api-keys': {
    codex: [{ name: 'opencode', priority: 20, keys: [{ 'api-key': 'sk-codex-aaaa' }] }],
    claude: [
      { name: 'claude-off', keys: [{ 'api-key': 'sk-claude-bbbb', 'excluded-models': ['*'] }] },
    ],
  },
};
const FILES: AuthFileItem[] = [
  { name: 'main.json', type: 'codex', email: 'main@example.com', priority: 0 },
  { name: 'runtime', type: 'gemini', runtimeOnly: true },
];

/** One row's markup: from its key to the next row. */
const rowMarkup = (html: string, key: string): string => {
  const rest = html.slice(html.indexOf(`data-member-key="${key}"`));
  const next = rest.indexOf('data-member-key=', 1);
  return next < 0 ? rest : rest.slice(0, next);
};

const restores: Array<{ mockRestore: () => void }> = [];
afterEach(() => {
  restores.splice(0).forEach((spy) => spy.mockRestore());
});

// i18n is a process-wide singleton shared with other test files.
const initialLanguage = i18n.language;
afterAll(async () => {
  await i18n.changeLanguage(initialLanguage);
});

describe('routing board rendering', () => {
  test('renders tiers in the order they are tried, with accessible controls', async () => {
    await i18n.changeLanguage('zh-CN');
    const board = buildRoutingBoard(RAW, FILES);
    const draft = draftFromBoard(board);
    const html = renderToStaticMarkup(
      createElement(TierList, {
        members: new Map(board.members.map((member) => [member.key, member])),
        draft,
        preview: resolveRoute(board, draft, { channels: {}, credentials: {} }, null, 0),
        priorities: {
          'key:codex:0:0': 20,
          'key:claude:0:0': 0,
          'cred:main.json': 0,
          'cred:runtime': 0,
        },
        model: null,
        nowMs: 0,
        theme: 'light',
        onMove: () => {},
        onStep: () => {},
        onEditWeights: () => {},
      })
    );
    const names = [...html.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map(([, name]) => name);
    expect(names).toEqual([
      i18n.t('routing.tier_primary'),
      i18n.t('routing.tier_backup', { index: 1 }),
    ]);
    // The normal case needs no words: the first tier serves, the next one waits.
    expect(html).not.toContain(i18n.t('routing.tier_state_active'));
    expect(html).toContain('main@example.com');
    expect(html).toContain('aria-haspopup="menu"');
    // Runtime-only credentials show a lock instead of a drag handle and are not draggable.
    expect(html).toMatch(/draggable="false"[^>]*data-member-key="cred:runtime"/);
    expect(html).not.toContain('sk-codex-aaaa');
  });

  test('API keys show their configured disabled state; only enabled ones note missing cooldowns', async () => {
    await i18n.changeLanguage('zh-CN');
    const board = buildRoutingBoard(RAW, FILES);
    const draft = draftFromBoard(board);
    const html = renderToStaticMarkup(
      createElement(TierList, {
        members: new Map(board.members.map((member) => [member.key, member])),
        draft,
        preview: resolveRoute(board, draft, { channels: {}, credentials: {} }, null, 0),
        priorities: {},
        model: null,
        nowMs: 0,
        theme: 'light',
        onMove: () => {},
        onStep: () => {},
        onEditWeights: () => {},
      })
    );
    // CSS Modules are not compiled under bun:test; the route state drives the dimmed style.
    const rowState = (key: string) =>
      html.match(new RegExp(`data-member-key="${key}" data-state="([^"]*)"`))?.[1] ?? '';

    // Disabled in configuration: reliable, so marked and dimmed, with no cooldown note.
    const disabledKey = rowMarkup(html, 'key:claude:0:0');
    expect(disabledKey).toContain('已停用');
    expect(disabledKey).not.toContain('无冷却信息');
    expect(rowState('key:claude:0:0')).toBe('disabled');

    // Enabled API key: normal; the missing-runtime-state note lives in its tooltip, not inline.
    const enabledKey = rowMarkup(html, 'key:codex:0:0');
    const rowTitle = (key: string) =>
      html.match(new RegExp(`title="([^"]*)" data-member-key="${key}"`))?.[1] ?? '';
    expect(rowTitle('key:codex:0:0')).toContain('无冷却信息');
    expect(enabledKey).not.toContain('无冷却信息');
    expect(rowTitle('key:claude:0:0')).not.toContain('无冷却信息');
    expect(enabledKey).not.toContain('已停用');
    expect(rowState('key:codex:0:0')).toBe('serving');

    // Credentials report real runtime state and never carry the note.
    expect(rowMarkup(html, 'cred:main.json')).not.toContain('无冷却信息');
  });

  test('a model preview says which tier serves it and which tiers it skips', async () => {
    await i18n.changeLanguage('en');
    const board = buildRoutingBoard(RAW, FILES);
    const draft = draftFromBoard(board);
    const catalog = {
      channels: { codex: ['gpt-test'] },
      credentials: { 'main.json': ['other-model'], runtime: [] },
    };
    const html = renderToStaticMarkup(
      createElement(TierList, {
        members: new Map(board.members.map((member) => [member.key, member])),
        draft,
        preview: resolveRoute(board, draft, catalog, 'gpt-test', 0),
        priorities: {},
        model: 'gpt-test',
        nowMs: 0,
        theme: 'light',
        onMove: () => {},
        onStep: () => {},
        onEditWeights: () => {},
      })
    );
    const [first, second] = html.split('<h2').slice(1);
    expect(first).toContain(i18n.t('routing.tier_state_active'));
    expect(second).toContain(i18n.t('routing.tier_state_skipped_model'));
  });

  test('shares appear only when the members of a tier take different ones', async () => {
    await i18n.changeLanguage('en');
    const board = buildRoutingBoard(
      {
        routing: { strategy: 'weighted-round-robin' },
        'api-keys': {
          codex: [
            { name: 'a', keys: [{ 'api-key': 'sk-aaaa' }] },
            { name: 'b', keys: [{ 'api-key': 'sk-bbbb' }] },
          ],
        },
      },
      []
    );
    const render = (weight: number | null) => {
      const draft = draftFromBoard(board);
      draft.weights[board.members[0].key] = [weight];
      return renderToStaticMarkup(
        createElement(TierList, {
          members: new Map(board.members.map((member) => [member.key, member])),
          draft,
          preview: resolveRoute(board, draft, { channels: {}, credentials: {} }, null, 0),
          priorities: {},
          model: null,
          nowMs: 0,
          theme: 'light',
          onMove: () => {},
          onStep: () => {},
          onEditWeights: () => {},
        })
      );
    };
    expect(render(null)).not.toContain('50%');
    expect(render(3)).toContain('75%');
    expect(render(3)).toContain('25%');
  });

  test('every strategy is a radio with one visible line that describes it', async () => {
    await i18n.changeLanguage('en');
    const html = renderToStaticMarkup(
      createElement(PolicyPanel, {
        settings: {
          strategy: 'weighted-round-robin',
          sessionAffinity: false,
          requestRetry: 3,
          maxRetryCredentials: 0,
        },
        onChange: () => {},
      })
    );
    expect(html).toContain(`<legend>${i18n.t('routing.strategy_label')}</legend>`);
    const radios = html.match(/<input\b[^>]*type="radio"[^>]*>/g) ?? [];
    expect(radios).toHaveLength(4);
    expect(radios.filter((radio) => radio.includes('checked=""'))).toHaveLength(1);
    for (const strategy of [
      'earliest-reset',
      'round-robin',
      'weighted-round-robin',
      'fill-first',
    ]) {
      const radio = radios.find((tag) => tag.includes(`value="${strategy}"`)) ?? '';
      expect(radio.includes('checked=""')).toBe(strategy === 'weighted-round-robin');
      const descriptionId = radio.match(/aria-describedby="([^"]*)"/)?.[1];
      const description = i18n.t(`routing.strategy_${strategy.replace(/-/g, '_')}_desc`);
      expect(html).toMatch(
        new RegExp(`<span id="${descriptionId}"(?![^>]*hidden)[^>]*>${description}</span>`)
      );
    }
  });

  test('affinity and retry controls are labelled and described by their explanation', async () => {
    await i18n.changeLanguage('en');
    const html = renderToStaticMarkup(
      createElement(PolicyPanel, {
        settings: {
          strategy: 'round-robin',
          sessionAffinity: true,
          requestRetry: 1,
          maxRetryCredentials: 0,
        },
        onChange: () => {},
      })
    );
    for (const [label, desc] of [
      ['affinity_label', 'affinity_desc'],
      ['request_retry', 'request_retry_desc'],
      ['max_retry_credentials', 'max_retry_credentials_desc'],
    ]) {
      const labelTag = html.match(
        new RegExp(`<label for="([^"]+)"[^>]*>${i18n.t(`routing.${label}`)}</label>`)
      );
      expect(labelTag).not.toBeNull();
      // The affinity switch carries its description on the element before its input.
      const input =
        html.match(
          new RegExp(
            `(?:<span[^>]*role="switch"[^>]*><span[^>]*></span></span>)?<input[^>]*id="${labelTag![1]}"[^>]*>`
          )
        )?.[0] ?? '';
      const descId = input.match(/aria-describedby="([^"]*)"/)?.[1];
      expect(html).toContain(`<span id="${descId}" hidden="">${i18n.t(`routing.${desc}`)}</span>`);
      // One InfoTip carries the same text for everyone else.
      expect(html).toContain(`aria-label="More information about ${i18n.t(`routing.${label}`)}"`);
    }
  });

  test('styles respect reduced motion and the route is registered behind navigation', () => {
    const page = readFileSync('src/features/routing/RoutingPage.module.scss', 'utf8');
    const row = readFileSync('src/features/routing/components/MemberRow.module.scss', 'utf8');
    expect(page).toContain('@media (prefers-reduced-motion: reduce)');
    expect(row).toContain('@media (prefers-reduced-motion: reduce)');
    expect(readFileSync('src/router/MainRoutes.tsx', 'utf8')).toContain(
      "{ path: '/routing', element: <RoutingPage /> }"
    );
  });
});

describe('applying a routing plan', () => {
  const planFor = () => {
    const board = buildRoutingBoard(RAW, FILES);
    const draft = draftFromBoard(board);
    draft.tiers = moveMember(draft.tiers, 'cred:main.json', { kind: 'gap', index: 0 });
    // Joining the runtime-only credential's tier takes its fixed priority.
    draft.tiers = moveMember(draft.tiers, 'key:codex:0:0', { kind: 'tier', tierId: 'p0' });
    draft.settings = { ...draft.settings, sessionAffinity: true };
    return { board, plan: buildRoutingPlan(board, draft) };
  };

  const capturedClient = () => {
    const client = apiClient.captureConnection();
    restores.push(spyOn(apiClient, 'captureConnection').mockReturnValue(client));
    return client;
  };

  test('writes credentials first, then the configuration once against a fresh read', async () => {
    const client = capturedClient();
    const calls: string[] = [];
    const patchFields = mock(async (name: string) => {
      calls.push(`fields:${name}`);
      return {};
    });
    restores.push(spyOn(authFilesApi, 'patchFields').mockImplementation(patchFields));
    restores.push(
      spyOn(client, 'getRaw').mockImplementation((async (url: string) => {
        calls.push(`get:${url}`);
        return { data: RAW, headers: { etag: '"fresh"' } };
      }) as typeof client.getRaw)
    );
    const patch = mock(async (url: string, body: unknown) => {
      calls.push(`patch:${url}`);
      return body;
    });
    restores.push(spyOn(client, 'patch').mockImplementation(patch as typeof client.patch));

    const { board, plan } = planFor();
    const result = await routingApi.applyPlan(board, plan);

    expect(calls).toEqual(['fields:main.json', 'get:/config', 'patch:/config']);
    expect(result.failed).toBeNull();
    expect(result.applied).toEqual(['cred:main.json', 'key:codex:0:0', 'settings']);
    const body = patch.mock.calls[0][1] as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(patch).toHaveBeenCalledWith('/config', body, { headers: { 'If-Match': '"fresh"' } });
    expect(body.routing).toEqual({ 'session-affinity': true });
    expect(plan.priorities).toEqual({ 'cred:main.json': 10, 'key:codex:0:0': 0 });
    expect(body['api-keys'].codex[0].keys[0].priority).toBe(0);
  });

  for (const etag of [undefined, '"stale"']) {
    test(`keeps applied credentials when config ETag is ${etag ?? 'missing'}`, async () => {
      const client = capturedClient();
      restores.push(spyOn(authFilesApi, 'patchFields').mockResolvedValue({}));
      restores.push(
        spyOn(client, 'getRaw').mockImplementation((async () => ({
          data: RAW,
          headers: { etag },
        })) as typeof client.getRaw)
      );
      const preconditionFailed = Object.assign(new Error('Precondition failed'), { status: 412 });
      const patch = spyOn(client, 'patch').mockRejectedValue(preconditionFailed);
      restores.push(patch);
      const { board, plan } = planFor();
      const result = await routingApi.applyPlan(board, plan);
      expect(result.applied).toEqual(['cred:main.json']);
      expect(result.failed?.key).toBe('config');
      expect(result.notAttempted).toEqual(['key:codex:0:0', 'settings']);
      if (etag) {
        expect(patch).toHaveBeenCalledTimes(1);
        expect(patch.mock.calls[0][2]).toEqual({ headers: { 'If-Match': etag } });
        expect(result.failed?.error).toBe(preconditionFailed);
      } else {
        expect(patch).not.toHaveBeenCalled();
      }
    });
  }

  test('stops at the first failed credential and reports what was not attempted', async () => {
    restores.push(
      spyOn(authFilesApi, 'patchFields').mockImplementation(async () => {
        throw new Error('boom');
      })
    );
    const patch = spyOn(apiClient, 'patch');
    restores.push(patch);

    const { board, plan } = planFor();
    const result = await routingApi.applyPlan(board, plan);

    expect(result.failed?.key).toBe('cred:main.json');
    expect(result.applied).toEqual([]);
    expect(result.notAttempted).toEqual(['key:codex:0:0', 'settings']);
    expect(patch).not.toHaveBeenCalled();
  });
});
