// Secondary text on the dashboard and system pages: nothing restates a heading. Static markup
// only; hover, focus and tap behaviour and the visual layout need a browser.

import { afterAll, describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../src/i18n/index';
import { DashboardPage } from '../src/features/dashboard/DashboardPage';
import { AttentionList } from '../src/features/dashboard/components/AttentionList';
import { TrafficPanel } from '../src/features/dashboard/components/TrafficPanel';
import { SystemPage } from '../src/pages/SystemPage';

// Injected by Vite at build time; the system page reads it during render.
(globalThis as { __APP_VERSION__?: string }).__APP_VERSION__ = '0.0.0-test';

const initialLanguage = i18n.language;
afterAll(async () => {
  await i18n.changeLanguage(initialLanguage);
});

const renderPage = (component: () => ReturnType<typeof createElement> | null) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, createElement(component)));
const markup = (element: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, element));

const traffic = (failed: number) => ({
  buckets: [
    { time: '10:00-10:10', success: 3, failed: 0 },
    { time: '10:10-10:20', success: 5, failed },
  ],
  totalSuccess: 8,
  totalFailure: failed,
  total: 8 + failed,
  successRate: (8 / (8 + failed)) * 100,
  peakTotal: 5 + failed,
  peakIndex: 1,
  windowMinutes: 20,
});

describe('dashboard', () => {
  test('names the connection state and stays quiet while there is nothing to show', async () => {
    await i18n.changeLanguage('en');
    const html = renderPage(DashboardPage);
    expect(html).toContain(i18n.t('common.disconnected'));
    expect(html).not.toContain(i18n.t('dashboard.all_clear'));
    expect(html).not.toContain('<section');
  });

  test('traffic shows failures and a provider split only when they exist', async () => {
    await i18n.changeLanguage('en');
    const one = [{ id: 'claude', total: 8, failure: 0 }];
    const healthy = markup(createElement(TrafficPanel, { traffic: traffic(0), providers: one }));
    expect(healthy).toContain('100%');
    expect(healthy).not.toContain('<b>0</b>');
    expect(healthy).not.toContain('Claude');

    const failing = markup(
      createElement(TrafficPanel, {
        traffic: traffic(2),
        providers: [...one, { id: 'codex', total: 2, failure: 2 }],
      })
    );
    expect(failing).toContain(`${i18n.t('stats.failure')} <b>2</b>`);
    expect(failing).toContain('Claude');
    expect(failing).toContain('Codex');
    // The chart can be read without a pointer.
    expect(failing).toMatch(/role="slider"[^>]*tabindex="0"/i);
    expect(failing).toContain('aria-valuetext="10:10-10:20, Success 5, Failure 2"');
  });

  test('a long attention list keeps the rest one click away', async () => {
    await i18n.changeLanguage('en');
    const files = Array.from({ length: 6 }, (_, index) => ({
      name: `account-${index}.json`,
      type: 'claude',
      unavailable: true,
    }));
    const html = markup(
      createElement(AttentionList, {
        problems: files,
        accountName: (file) => file.name,
        resolvedTheme: 'light',
      })
    );
    expect(html).toContain('6 accounts need attention');
    expect(html.match(/<a /g)).toHaveLength(4);
    expect(html).toContain('/auth-files?search=account-0.json');
    expect(html).toMatch(/<button[^>]*aria-expanded="false"[^>]*>Show 2 more<\/button>/);
  });
});

describe('system page', () => {
  test('links are plain and point to the running forks', async () => {
    await i18n.changeLanguage('en');
    const html = renderPage(SystemPage);
    const links = html.match(/<a href="https:[\s\S]*?<\/a>/g) ?? [];
    expect(links.map((link) => link.match(/href="([^"]*)"/)?.[1])).toEqual([
      'https://github.com/kevin0xf/CLIProxyAPI',
      'https://github.com/kevin0xf/Cli-Proxy-API-Management-Center',
      'https://help.router-for.me/',
    ]);
    for (const link of links)
      expect(link).toMatch(/^<a [^>]*rel="noopener noreferrer"[^>]*>[^<]+<\/a>$/);
  });

  test('the version, the update check and clearing the login data are named actions', async () => {
    await i18n.changeLanguage('en');
    const html = renderPage(SystemPage);
    expect(html).toContain(`aria-label="${i18n.t('footer.version')} 0.0.0-test"`);
    expect(html).toContain(i18n.t('system_info.version_check_button'));
    expect(html).toContain(i18n.t('system_info.clear_login_button'));
  });
});
