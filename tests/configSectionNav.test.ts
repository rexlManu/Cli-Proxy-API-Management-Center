import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18n from '@/i18n';
import { SectionNav, type SectionNavProps } from '@/features/config/components/SectionNav';
import { CONFIG_TAB_IDS } from '@/features/config/constants';

const render = (props: Partial<SectionNavProps> = {}) =>
  renderToStaticMarkup(
    createElement(SectionNav, {
      active: 'common',
      errorCounts: {},
      dirtyTabs: new Set(),
      onChange: () => {},
      ...props,
    })
  );
const title = (id: string) => i18n.t(`config_management.visual.sections.${id}.title`);

describe('config section list', () => {
  test('shows every section at once and marks the open one', () => {
    const markup = render({ active: 'network' });
    const tabs = markup.match(/<button\b[^>]*role="tab"[^>]*>/g) ?? [];
    expect(tabs).toHaveLength(CONFIG_TAB_IDS.length);
    expect(markup).toContain('aria-orientation="vertical"');
    const selected = tabs.filter((tab) => tab.includes('aria-selected="true"'));
    expect(selected).toHaveLength(1);
    expect(selected[0]).toContain('id="config-tab-network"');
    expect(tabs.filter((tab) => tab.includes('tabindex="0"'))).toEqual(selected);
  });

  test('announces validation errors and unsaved changes in the section name', () => {
    const markup = render({ errorCounts: { streaming: 2 }, dirtyTabs: new Set(['streaming']) });
    const accessibleLabel = [
      title('streaming'),
      i18n.t('config_management.meta_errors', { count: 2 }),
      i18n.t('config_management.status_dirty_short'),
    ].join(', ');
    expect(markup).toContain(`aria-label="${accessibleLabel}"`);
  });

  test('phones get one named select that keeps the state of the open section', () => {
    const markup = render({ compact: true, active: 'payload', dirtyTabs: new Set(['payload']) });
    expect(markup).not.toContain('role="tab"');
    expect(markup).toContain(`aria-label="${i18n.t('config_management.sections_label')}"`);
    expect(markup).toContain(
      `${title('payload')} (${i18n.t('config_management.status_dirty_short')})`
    );
  });
});
