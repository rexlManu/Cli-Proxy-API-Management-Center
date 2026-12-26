import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';

/** YAML in category colours: they tell kinds of token apart without saying good or bad. */
const highlight = syntaxHighlighting(
  HighlightStyle.define([
    { tag: [tags.propertyName, tags.definition(tags.propertyName)], color: 'var(--cat-7)' },
    { tag: tags.string, color: 'var(--cat-5)' },
    { tag: tags.special(tags.string), color: 'var(--cat-5)' },
    { tag: [tags.keyword, tags.typeName, tags.labelName], color: 'var(--cat-8)' },
    { tag: [tags.separator, tags.punctuation, tags.meta], color: 'var(--text-3)' },
    { tag: tags.comment, color: 'var(--text-3)', fontStyle: 'italic' },
  ])
);

const createTheme = (dark: boolean) => [
  EditorView.theme(
    {
      '&': { backgroundColor: 'transparent', color: 'var(--text-1)', fontSize: '13px' },
      '&.cm-focused': { outline: 'none' },
      '.cm-scroller': {
        fontFamily: 'var(--font-code)',
        lineHeight: '1.55',
        overscrollBehavior: 'contain',
      },
      '.cm-content': { caretColor: 'var(--brand-hi)', padding: '8px 0' },
      '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--brand-hi)' },
      '.cm-placeholder': { color: 'var(--text-4)' },
      // Opaque, because long lines scroll below it.
      '.cm-gutters': {
        backgroundColor: 'var(--solid-1)',
        borderRight: '1px solid var(--line)',
        color: 'var(--text-3)',
      },
      '.cm-lineNumbers .cm-gutterElement': { minWidth: '40px', padding: '0 8px 0 12px' },
      '.cm-activeLine': { backgroundColor: 'var(--glint)' },
      '.cm-activeLineGutter': { backgroundColor: 'var(--surface-2)', color: 'var(--text-1)' },
      '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground':
        { backgroundColor: 'var(--brand-a28)' },
      '.cm-selectionMatch': { backgroundColor: 'var(--surface-4)' },
      '.cm-searchMatch': { backgroundColor: 'rgb(var(--warn-rgb) / 0.28)' },
      '.cm-searchMatch-selected': { outline: '2px solid var(--focus)' },
      '&.cm-focused .cm-matchingBracket': { backgroundColor: 'var(--surface-4)' },
      '&.cm-focused .cm-nonmatchingBracket': { color: 'var(--negative)' },
      '.cm-foldPlaceholder': {
        backgroundColor: 'var(--surface-3)',
        border: 'none',
        color: 'var(--text-2)',
      },
      '.cm-panels': { backgroundColor: 'var(--solid-1)', color: 'var(--text-1)' },
      '.cm-panels.cm-panels-top': { borderBottom: '1px solid var(--line)' },
      '.cm-panels.cm-panels-bottom': { borderTop: '1px solid var(--line)' },
      '.cm-textfield': {
        backgroundColor: 'var(--well)',
        border: '1px solid var(--line-2)',
        borderRadius: 'var(--r-sm)',
      },
      '.cm-button': {
        backgroundImage: 'var(--btn)',
        border: 'none',
        borderRadius: 'var(--r-sm)',
        boxShadow: 'var(--btn-shadow)',
        color: 'var(--text-1)',
      },
      '.cm-tooltip': {
        backgroundColor: 'var(--solid-2)',
        border: 'none',
        borderRadius: 'var(--r-sm)',
        boxShadow: 'var(--shadow-2)',
      },
    },
    { dark }
  ),
  highlight,
];

/** The tokens carry the colours; `dark` only picks CodeMirror's own defaults. */
export const sourceEditorThemes = { dark: createTheme(true), light: createTheme(false) };
