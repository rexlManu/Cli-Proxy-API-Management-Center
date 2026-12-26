# Design

The panel uses **ayane**, a dark-first design system for dense product UI: its own yellow preset, style Lit, default density, dark (home) and light. It is an Operate surface. People scan it, act and leave.

Tokens and recipes live in `src/styles/ayane/`, the vendored components in `src/components/ayane/`, the panel's own shared pieces in `src/components/ui/`. This file says how to use them. `src/features/externalProxies/` is the reference page.

## Layers

| Layer | Recipe |
|---|---|
| Chrome: sidebar, phone top bar | `ay-chrome` |
| Ground: one brand light and a faint grain | painted once by `body::before`; never set a page background |
| Sheet: cards, tables, lists | `Card` (`ay-panel`) |
| Lit sheet: the one featured sheet | `<Card lit>`, at most one per page |
| Row inside a sheet or on the ground | `ListRow`, `StatusRow`, `Alert`, hairlines (`divide-line`, `border-line`) |
| Raised: buttons, keys | `Button`, `ay-raised`, `ay-key` |
| Floating: menus, tooltips, toasts, dialogs | the vendored components (`ay-float`, `ay-window`) |
| Wells: inputs, tracks, empty slots | `ay-well`, `ay-inset`, `ay-slot` |

- Do not nest sheets. They are translucent, so stacking shows. Use rows or hairlines inside.
- Hover is a wash (`ay-wash`, `hover:bg-surface-2`), never movement.
- Radii: `rounded-xs` 3, `sm` 5 (controls, rows), `md` 8 (sheets), `lg` 12 (dialogs). Round only for dots and radio buttons.

## Colour

Tokens only. No hex, no `dark:` forks, no gradients beyond the recipes. Colour carries meaning:

- `brand`: the one main action, the open page, focus, chart lines. Never data.
- `positive` / `negative`: good or bad for the reader. Positive is blue. Healthy is the normal state, so it stays ink.
- `warn`: needs attention. `gold`: a top plan.
- `cat-1` to `cat-10`: categories, through `Tag`. Never good or bad.
- Text: `fg-1` titles and values, `fg-2` body, `fg-3` labels and meta, `fg-4` placeholders and disabled only.
- Provider logos keep their colours (`ProviderLogo`).

## Type

Archivo, by inheritance; `font-mono` only for keys, paths, IDs, code and logs. Page title 20px, sheet title 14px, body 13px, labels 12px, never under 11px. Titles 600, labels 500. Big figures use `Stat` or `ay-fig`; every number that changes or lines up is `tabular-nums`. Sentence case.

## Layout

- A page is `flex flex-col gap-panels`: `PageHeader`, then sheets. The shell brings the padding and the width.
- The important numbers come first, without scrolling at 1440x900.
- One `primary` button per view. Rare or destructive actions go into an `ActionMenu` or appear on selection.
- Say a thing once. Hide what is empty: zero counters, unused tabs, unset values.
- An empty page says what is missing and offers the one next step (`EmptyState`). An error names the problem and the fix (`LoadError`).
- Works from 320px without horizontal page scroll; wide tables scroll inside their sheet. Touch targets are at least 40px (`pointer-coarse:`).

## Charts

Own SVG. One brand line with a soft fade, or flat bars with a 2px corner; several series: brand first, then category colours. Guides are `line` hairlines, axis text is 11 to 12px `fg-3`, tabular. The readout sits on `ay-float`. Usage bars are flat fills on an inset track (`QuotaLimitRow`): they show what is left, neutral, negative from 10%.

## Motion

Fades and washes, 120 to 240ms (`--t-fast`, `--t-base`, `--t-slow`, `ease-ui`). Floating layers fade, never zoom. No entrance on page load beyond the page fade, no lifts, no loops except for real waiting. Data that reloads keeps the last answer on screen; skeletons are for a first load. Reduced motion shows the final state.
