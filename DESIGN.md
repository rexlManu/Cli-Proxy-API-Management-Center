# Design

The panel belongs to salmen.dev: warm paper, ink, one blue, DM Sans, square edges. It is an Operate surface. People scan it, act and leave.

## Surfaces

- Flat. A panel differs from the page by its fill (`--bg-primary` on `--bg-secondary`). No border, no shadow, no gradient, no blur.
- Square. No rounded corners, except status dots, spinners and radio controls.
- Never put a panel inside a panel. Rows inside a panel are separated by space, or by one 1px `--border-color` line when they form a table.
- Only things that float (menus, dialogs, sheets, tooltips) use `--floating-surface` and `--floating-shadow`.
- Fields are filled with `--field-bg` and have no border. Focus is a 2px blue outline.

## Colour

- `--primary-solid` fills the one main action on a page and marks the open page in the sidebar. `--primary-color` is for links, focus and selection.
- Status colours carry status only. Healthy is the normal state, so it stays ink: do not paint "5 active" green.
- Provider logos keep their colours. Nothing else is decorated.

## Type

- DM Sans for everything. Monospace only for keys, paths, IDs, code and logs.
- Six sizes: 12, 13, 14, 16, 20, 28. Weights 450, 550, 700.
- Numbers that change or line up use `tabular-nums`.
- No labels above headings, no uppercase labels.

## Content

- One primary action per page. Rare or destructive actions go into a menu, behind "More", or appear on selection.
- Say a thing once. If the heading says it, the subtitle does not.
- Hide what is empty: zero counters, unused provider tabs, unset values. An empty page says what to do next and offers that action.
- Buttons name their action. Errors name the problem and the fix.

## Motion

- The signature: the blue marker in the sidebar slides to the open page.
- Everything else confirms something: a press (100ms), a state change (160 to 260ms), an opened panel. Use `--ease-out-strong`. Leaving is faster than arriving.
- Values that change move to their new value: bars grow from where they were, reordered rows travel to their place.
- No entrance animation on page load, no stagger over whole pages, no hover lift, no loops except for real waiting.
- `prefers-reduced-motion` removes movement and keeps colour and opacity changes.
