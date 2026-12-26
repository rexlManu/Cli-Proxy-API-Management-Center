import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import { plugin as shadcn } from '@shadcn/lint';

/** Folders on ayane. Add a feature here once its last SCSS module is gone. */
const AYANE_FOLDERS = [
  'src/components/common',
  'src/components/layout',
  'src/components/ui',
  'src/features/externalProxies',
];

// @shadcn/lint: DESIGN.md as lint errors that say what to use instead.
// Which classes a page may pass to an ayane component; the rest belongs to its variants.
const containers =
  '^(CardContent|CardHeader|CardFooter|Tabs|TabsContent|PopoverContent|SheetContent|SheetHeader|SheetBody|Field|FieldGroup|Collapsible|Stat|StatusFeed|TooltipContent|AccordionContent|ScrollArea)$';
const textParts =
  '^(CardTitle|CardDescription|DialogTitle|Label|FieldLabel|FieldDescription|FieldError|ProgressLabel|StatDelta|Kbd|DropdownMenuItem|TabsTrigger|InputGroupInput|ListRowValue|Table|AlertTitle|AlertDialogDescription)$';
const tableParts = '^(TableHead|TableCell|TableRow)$';
const sections = '^(EmptyState|List|Accordion|AccordionItem|SidebarFooter)$';
const allCategories = ['layout', 'color', 'typography', 'spacing', 'shape', 'effects', 'motion'];

export default tseslint.config(
  { ignores: ['dist'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Pages in this app intentionally start async data loads from effects. Those loaders
      // synchronously expose their loading state before awaiting the Management API.
      'react-hooks/set-state-in-effect': 'off',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['src/components/ayane/**/*.tsx'],
    rules: {
      // Vendored files export their variants and hooks next to the component.
      'react-refresh/only-export-components': 'off',
    },
  },
  {
    files: AYANE_FOLDERS.map((folder) => `${folder}/**/*.tsx`),
    plugins: { shadcn },
    settings: {
      shadcn: {
        note: 'Read DESIGN.md and src/styles/ayane/ui.css (tokens and ay-* recipes) before adding an exception.',
      },
    },
    rules: {
      'shadcn/no-raw-colors': 'error',
      'shadcn/no-unknown-classes': [
        'error',
        // Hooks for SCSS modules of pages that are not on ayane yet (src/styles/legacy.scss).
        { allow: ['btn', 'input', 'form-group', 'form-label-row', 'login-reveal-veil'] },
      ],
      'shadcn/no-arbitrary-values': [
        'error',
        {
          allow: [
            'max-w',
            'min-w',
            'max-h',
            'min-h',
            'grid-cols',
            'grid-rows',
            'aspect',
            'transition',
          ],
        },
      ],
      'shadcn/no-restyle': [
        'error',
        {
          allow: ['layout', 'ay-stale'],
          contracts: [
            {
              pattern: '^Card$',
              allow: ['layout', 'ay-stale', 'spacing'],
              deny: ['p-*', 'px-*'],
              message:
                '<Card> takes its padding from --pad-card. Use size="sm", gap, or py-0 / pb-0 for content that runs flush.',
            },
            {
              pattern: containers,
              allow: [
                'layout',
                'ay-stale',
                'spacing',
                'typography',
                'text-color',
                'border-w-t',
                'border-color',
              ],
            },
            { pattern: textParts, allow: ['layout', 'typography', 'text-color', 'gap'] },
            {
              pattern: tableParts,
              allow: [
                'layout',
                'typography',
                'text-color',
                'spacing',
                'bg-solid-1',
                'bg-transparent',
              ],
            },
            {
              pattern: sections,
              allow: [
                'layout',
                'spacing',
                'typography',
                'border-w-t',
                'border-w-b',
                'border-color',
              ],
            },
            { pattern: '^Tag$', allow: ['layout', 'typography', 'text-color', 'px-0'] },
            { pattern: '^(Icon[A-Z]|.*Icon$)', allow: ['layout', 'color', 'motion', 'transform'] },
            { pattern: '^Skeleton$', allow: ['layout', 'shape'] },
            { pattern: '(Trigger|^SheetClose|^SidebarProvider)$', allow: allCategories },
          ],
        },
      ],
    },
  }
);
