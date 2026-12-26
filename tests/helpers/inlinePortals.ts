import { mock } from 'bun:test';
import { createElement, Fragment, type ReactNode } from 'react';

/**
 * Base UI renders dialogs and menus into a portal that only exists in a browser, so static
 * markup would leave them out. Tests render them in place instead.
 */
void mock.module(
  Bun.fileURLToPath(
    new URL(
      '../../node_modules/@base-ui/react/utils/popups/portal/FloatingPortal.mjs',
      import.meta.url
    )
  ),
  () => ({
    FloatingPortal: ({ children }: { children?: ReactNode }) =>
      createElement(Fragment, null, children),
    usePortalContext: () => null,
    useFloatingPortalNode: () => ({ node: null, nodeId: undefined, subtree: null }),
  })
);
