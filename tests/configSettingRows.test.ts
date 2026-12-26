// 设置行原语：开关 / 输入 / 下拉 / 区块编辑器共用一副骨架，
// 以及每种行的标签与描述关联。
// 说明文字默认收进标题后的 InfoTip，并以视觉隐藏副本留给 aria-describedby；
// keepDescriptionVisible 让它照旧作为可见的一行。

import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import {
  BlockSetting,
  FieldShell,
  LinkSetting,
  SelectSetting,
  SettingDisclosure,
  SettingList,
  TextSetting,
  ToggleSetting,
} from '@/features/config/components/fields/FieldPrimitives';

const noop = () => {};
const translations = i18n.cloneInstance({ lng: 'en' });
const render = (element: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement(I18nextProvider, { i18n: translations }, element));
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const infoTipsOf = (markup: string) => markup.match(/<button\b[^>]*data-info-tip=""[^>]*>/g) ?? [];
/** The element carrying `id`, with its text content. */
const elementById = (markup: string, id: string) =>
  markup.match(new RegExp(`<(\\w+)\\b[^>]*\\bid="${id}"[^>]*>(.*?)</\\1>`))?.[0] ?? '';

const probe = (name: string) => createElement('i', { key: name, 'data-name': name });

describe('setting groups', () => {
  test('renders an optional group heading with its description in an InfoTip', () => {
    const markup = render(
      createElement(SettingList, { title: 'Codex', description: 'Group hint' }, probe('a'))
    );
    expect(markup).toContain('<h3');
    expect(markup).toContain('Codex');
    expect(markup).not.toMatch(/<p\b/);
    const [tip] = infoTipsOf(markup);
    expect(attr(tip, 'aria-label')).toBe('More information about Codex');
    // The InfoTip carries its own hidden copy for assistive tech.
    const copy = elementById(markup, attr(tip, 'aria-describedby')!);
    expect(copy).toContain(' hidden=""');
    expect(copy).toContain('Group hint');
    // The InfoTip is a sibling of the heading, never part of its accessible name.
    expect(markup).toMatch(/<h3\b[^>]*>Codex<\/h3><button/);
    expect(render(createElement(SettingList, null, probe('a')))).not.toContain('<h3');
  });

  test('keepDescriptionVisible keeps the group description as a visible line', () => {
    const markup = render(
      createElement(
        SettingList,
        { title: 'Codex', description: 'Group hint', keepDescriptionVisible: true },
        probe('a')
      )
    );
    expect(markup).toMatch(/<p\b[^>]*>Group hint<\/p>/);
    expect(infoTipsOf(markup)).toHaveLength(0);
  });
});

describe('setting row accessibility', () => {
  test('toggle rows label the switch and describe it with the hint', () => {
    const markup = render(
      createElement(ToggleSetting, {
        fieldId: 'debug',
        label: 'Debug',
        description: 'Verbose logs',
        checked: true,
        onChange: noop,
      })
    );
    expect(markup).toContain('id="cfg-field-debug"');
    const input = markup.match(/<input\b[^>]*type="checkbox"[^>]*>/)?.[0] ?? '';
    expect(input).toContain('checked=""');
    const id = attr(input, 'id');
    expect(id).toBeTruthy();
    expect(markup).toContain(`for="${id}"`);
    const toggle = markup.match(/<span\b[^>]*role="switch"[^>]*>/)?.[0] ?? '';
    expect(attr(toggle, 'aria-describedby')).toBe(`${id}-hint`);
    expect(markup).toContain(`id="${id}-hint"`);
  });

  test('descriptions move into an InfoTip after the label and stay readable to assistive tech', () => {
    const markup = render(
      createElement(ToggleSetting, {
        fieldId: 'debug',
        label: 'Debug',
        description: 'Verbose logs',
        checked: false,
        onChange: noop,
      })
    );
    const input = markup.match(/<input\b[^>]*type="checkbox"[^>]*>/)?.[0] ?? '';
    const hintId = `${attr(input, 'id')}-hint`;
    // The described-by target is still in the DOM, visually hidden rather than removed.
    const hint = elementById(markup, hintId);
    expect(attr(hint, 'class')?.split(' ')).toContain('visually-hidden-focusable');
    expect(hint).toContain('Verbose logs');
    // One InfoTip, right after the <label> (outside it), reusing that same hidden copy.
    const tips = infoTipsOf(markup);
    expect(tips).toHaveLength(1);
    expect(tips[0]).toContain('type="button"');
    expect(attr(tips[0], 'aria-label')).toBe('More information about Debug');
    expect(attr(tips[0], 'aria-describedby')).toBe(hintId);
    expect(markup).toMatch(/<label\b[^>]*>Debug<\/label><button\b[^>]*data-info-tip/);
    // No second copy of the text: the InfoTip points at the row's hidden description.
    expect(markup.split('Verbose logs')).toHaveLength(2);
  });

  test('keepDescriptionVisible renders the description as a visible line without an InfoTip', () => {
    const markup = render(
      createElement(TextSetting, {
        fieldId: 'authDir',
        label: 'Auth directory',
        description: 'Credentials are stored here in plain text',
        keepDescriptionVisible: true,
        value: '',
        onChange: noop,
      })
    );
    const input = markup.match(/<input\b[^>]*>/)?.[0] ?? '';
    const hintId = `${attr(input, 'id')}-hint`;
    expect(attr(input, 'aria-describedby')).toBe(hintId);
    const hint = elementById(markup, hintId);
    expect(hint).toContain('Credentials are stored here in plain text');
    expect(hint).not.toContain('visually-hidden');
    expect(infoTipsOf(markup)).toHaveLength(0);
  });

  test('rows without a description render no InfoTip and no hint element', () => {
    const markup = render(
      createElement(ToggleSetting, { fieldId: 'x', label: 'X', checked: false, onChange: noop })
    );
    expect(infoTipsOf(markup)).toHaveLength(0);
    expect(markup).not.toContain('-hint"');
    expect(markup).not.toContain('aria-describedby');
  });

  test('text rows put the error before the hint and flag the input invalid', () => {
    const markup = render(
      createElement(TextSetting, {
        fieldId: 'port',
        label: 'Port',
        description: 'Listen port',
        error: 'Invalid port',
        type: 'number',
        value: '',
        onChange: noop,
        disabled: true,
      })
    );
    const input = markup.match(/<input\b[^>]*>/)?.[0] ?? '';
    const id = attr(input, 'id');
    expect(markup).toContain(`for="${id}"`);
    expect(attr(input, 'aria-describedby')).toBe(`${id}-error ${id}-hint`);
    expect(input).toContain('aria-invalid="true"');
    expect(input).toContain('type="number"');
    expect(input).toContain('disabled=""');
    expect(input).not.toContain('min=');
    // Errors stay visible: a plain line, never hidden, never in a tooltip.
    const error = elementById(markup, `${id}-error`);
    expect(error).toContain('Invalid port');
    expect(error).not.toContain('visually-hidden');
    expect(elementById(markup, `${id}-hint`)).toContain('visually-hidden-focusable');
  });

  test('adornments render inside the control without replacing the value', () => {
    const markup = render(
      createElement(TextSetting, {
        fieldId: 'streamingKeepaliveSeconds',
        label: 'Keepalive',
        value: '0',
        adornment: 'Disabled',
        onChange: noop,
      })
    );
    expect(markup).toContain('value="0"');
    expect(markup).toContain('Disabled');
    expect(markup).not.toContain('aria-describedby');
  });

  test('select rows label the trigger button by id and by aria-labelledby', () => {
    const markup = render(
      createElement(SelectSetting, {
        fieldId: 'routingStrategy',
        label: 'Strategy',
        value: 'a',
        options: [
          { value: 'a', label: 'Alpha' },
          { value: 'b', label: 'Beta' },
        ],
        onChange: noop,
      })
    );
    const button = markup.match(/<button\b[^>]*aria-haspopup="listbox"[^>]*>/)?.[0] ?? '';
    const id = attr(button, 'id');
    expect(markup).toContain(`for="${id}"`);
    const labelId = attr(button, 'aria-labelledby');
    expect(labelId).toContain('routingStrategy-label');
    expect(markup).toContain(`id="${labelId}"`);
    expect(markup).toContain('Alpha');
  });

  test('block rows wrap the editor in a named group and hand describedBy to it', () => {
    let received: { describedBy?: string; invalid: boolean } | undefined;
    const markup = render(
      createElement(BlockSetting, {
        fieldId: 'trustedProxies',
        label: 'Trusted proxies',
        description: 'CIDR list',
        error: 'Bad CIDR',
        children: (a11y: { describedBy?: string; invalid: boolean }) => {
          received = a11y;
          return createElement('textarea', { 'aria-describedby': a11y.describedBy });
        },
      })
    );
    const group = markup.match(/<div\b[^>]*role="group"[^>]*>/)?.[0] ?? '';
    const labelId = attr(group, 'aria-labelledby') ?? '';
    expect(labelId).toContain('trustedProxies-label');
    expect(markup).toContain(`id="${labelId}"`);
    expect(group).toContain('aria-invalid="true"');
    expect(received?.invalid).toBe(true);
    const ids = received?.describedBy?.split(' ') ?? [];
    expect(ids).toHaveLength(2);
    for (const id of ids) expect(markup).toContain(`id="${id}"`);
    expect(attr(group, 'aria-describedby')).toBe(received?.describedBy);
    // Block rows have no <label>: the InfoTip follows the title span.
    expect(markup).toMatch(/>Trusted proxies<\/span><button\b[^>]*data-info-tip/);
  });
});

describe('field shell hint', () => {
  test('moves the hint into an InfoTip and keeps a hidden copy when the caller wires hintId', () => {
    const markup = render(
      createElement(FieldShell, {
        label: 'Protocol',
        htmlFor: 'proto',
        hint: 'Leave empty to match all',
        hintId: 'proto-hint',
        children: createElement('input', { id: 'proto', 'aria-describedby': 'proto-hint' }),
      })
    );
    const [tip] = infoTipsOf(markup);
    expect(attr(tip, 'aria-describedby')).toBe('proto-hint');
    expect(elementById(markup, 'proto-hint')).toContain('visually-hidden-focusable');
  });

  test('without hintId the InfoTip carries the only copy', () => {
    const markup = render(
      createElement(FieldShell, { label: 'Protocol', hint: 'Leave empty', children: null })
    );
    expect(infoTipsOf(markup)).toHaveLength(1);
    expect(markup.split('Leave empty')).toHaveLength(2);
    expect(markup).not.toContain('visually-hidden');
  });

  test('keepHintVisible keeps the visible hint line', () => {
    const markup = render(
      createElement(FieldShell, {
        label: 'Protocol',
        hint: 'Leave empty',
        keepHintVisible: true,
        children: null,
      })
    );
    expect(infoTipsOf(markup)).toHaveLength(0);
    expect(markup).toContain('Leave empty');
    expect(markup).not.toContain('visually-hidden');
  });
});

describe('rows that hold something else than a value', () => {
  test('a link row names the setting and keeps the link reachable', () => {
    const markup = render(
      createElement(LinkSetting, {
        fieldId: 'apiKeys',
        label: 'Client API keys',
        children: createElement('a', { href: '#/api-keys' }, 'Open'),
      })
    );
    expect(markup).toContain('id="cfg-field-apiKeys"');
    expect(markup).toContain('Client API keys</span>');
    expect(markup).toContain('<a href="#/api-keys">Open</a>');
  });

  test('a disclosure is native details, so search can open it and find its fields', () => {
    const markup = render(
      createElement(
        SettingDisclosure,
        { label: 'TLS' },
        createElement(TextSetting, { fieldId: 'tlsCert', label: 'Cert', value: '', onChange: noop })
      )
    );
    expect(markup).toMatch(/^<details\b(?![^>]*\bopen\b)/);
    expect(markup).toMatch(/<summary\b[^>]*>.*TLS.*<\/summary>/);
    expect(markup).toContain('id="cfg-field-tlsCert"');
  });
});
