import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { FieldError } from '@/components/ayane/field';
import { Textarea } from '@/components/ayane/textarea';
import { Button } from '@/components/ui/Button';
import { IconChevronDown, IconChevronUp, IconPlus, IconTrash2 } from '@/components/ui/icons';
import { IconButton } from './IconButton';
import { serializeLiteralDraft } from './sensitiveReplacementDraft';

type Pattern = { pattern: string; replacement: string };
type LiteralRow = { id: string; key: string; value: string };
type PatternRow = Pattern & { id: string };

export interface HostProps {
  disabled?: boolean;
  /** id(s) of host-rendered hint text; attached to every match textarea's aria-describedby */
  describedBy?: string;
}

export interface LiteralReplacementEditorProps extends HostProps {
  value: Record<string, string>;
  onChange(value: Record<string, string>): void;
}

export interface PatternReplacementEditorProps extends HostProps {
  value: Pattern[];
  onChange(value: Pattern[]): void;
}

const wordSignature = (words: Record<string, string>) =>
  JSON.stringify(Object.entries(words).sort(([a], [b]) => a.localeCompare(b)));

const toLiteralRows = (words: Record<string, string>): LiteralRow[] =>
  Object.entries(words).map(([key, value], index) => ({ id: `l${index}`, key, value }));

const toPatternRows = (patterns: Pattern[]): PatternRow[] =>
  patterns.map((rule, index) => ({ ...rule, id: `p${index}` }));

/* ---------- Shared list view: both editors render rows through this ---------- */

type Kind = 'literal' | 'pattern';
type ViewRow = { id: string; match: string; replacement: string };
type Field = 'match' | 'replacement';
type Direction = -1 | 1;

const COPY: Record<
  Kind,
  {
    header: string;
    matchRow: string;
    valueRow: string;
    remove: string;
    add: string;
    empty: string;
    placeholder: string;
  }
> = {
  literal: {
    header: 'literal_key',
    matchRow: 'literal_key_row',
    valueRow: 'literal_value_row',
    remove: 'remove_literal',
    add: 'add_literal',
    empty: 'empty_literal',
    placeholder: 'Claude Code',
  },
  pattern: {
    header: 'pattern',
    matchRow: 'pattern_row',
    valueRow: 'pattern_value_row',
    remove: 'remove_pattern',
    add: 'add_pattern',
    empty: 'empty_pattern',
    placeholder: '(?m)^You are omp[^\\n]*\\n?',
  },
};

/* Two lines per rule on narrow hosts, one line from 28rem: `match → replacement [actions]`. */
const RULE_GRID =
  'grid min-w-0 flex-1 grid-cols-[1rem_minmax(0,1fr)_auto] items-start gap-2 @md:grid-cols-[minmax(0,1fr)_1rem_minmax(0,1fr)_auto]';
/** The head reserves the same width as the buttons, so both line up. */
const ACTIONS_WIDTH = {
  literal: 'w-7.5 pointer-coarse:w-10',
  pattern: 'w-22.5 pointer-coarse:w-30',
} satisfies Record<Kind, string>;
const RULE_FIELD = 'min-h-7.5 max-h-40 resize-y font-mono pointer-coarse:min-h-10';

type RowIds = {
  match: (id: string) => string;
  error: (id: string) => string;
  move: (id: string, direction: Direction) => string;
};

interface RuleRowProps {
  kind: Kind;
  row: ViewRow;
  index: number;
  count: number;
  ids: RowIds;
  invalid: boolean;
  ordered: boolean;
  disabled: boolean;
  describedBy?: string;
  onEdit(id: string, field: Field, value: string): void;
  onRemove(index: number): void;
  onMove(index: number, direction: Direction): void;
}

/** One rule, with its position in ordered lists and an error below the match. */
function RuleRow({
  kind,
  row,
  index,
  count,
  ids,
  invalid,
  ordered,
  disabled,
  describedBy,
  onEdit,
  onRemove,
  onMove,
}: RuleRowProps) {
  const { t } = useTranslation();
  const copy = COPY[kind];
  const position = index + 1;
  const text = (key: string) => t(`sensitive_replacements.${key}`, { row: position });

  return (
    <li className="flex gap-2">
      {ordered ? (
        <span
          aria-hidden="true"
          className="w-5 shrink-0 text-right text-xs leading-7.5 text-fg-3 tabular-nums"
        >
          {position}
        </span>
      ) : null}
      <div className={RULE_GRID}>
        <div className="col-span-2 flex min-w-0 flex-col gap-1 @md:col-span-1">
          <Textarea
            id={ids.match(row.id)}
            className={RULE_FIELD}
            rows={1}
            spellCheck={false}
            disabled={disabled}
            aria-label={text(copy.matchRow)}
            aria-invalid={invalid || undefined}
            aria-describedby={
              [describedBy, invalid && ids.error(row.id)].filter(Boolean).join(' ') || undefined
            }
            placeholder={copy.placeholder}
            value={row.match}
            onChange={(event) => onEdit(row.id, 'match', event.target.value)}
          />
          {invalid ? (
            <FieldError id={ids.error(row.id)} role="status">
              {text('duplicate_key')}
            </FieldError>
          ) : null}
        </div>
        <span
          aria-hidden="true"
          className="col-start-1 row-start-2 text-center leading-7.5 text-fg-3 @md:col-start-2 @md:row-start-1"
        >
          →
        </span>
        <Textarea
          className={cn(
            RULE_FIELD,
            'col-span-2 col-start-2 row-start-2 @md:col-span-1 @md:col-start-3 @md:row-start-1'
          )}
          rows={1}
          spellCheck={false}
          disabled={disabled}
          aria-label={text(copy.valueRow)}
          placeholder={text('replacement_placeholder')}
          value={row.replacement}
          onChange={(event) => onEdit(row.id, 'replacement', event.target.value)}
        />
        <div
          className={cn(
            'col-start-3 row-start-1 flex justify-end @md:col-start-4',
            ACTIONS_WIDTH[kind]
          )}
        >
          {ordered
            ? ([-1, 1] as const).map((direction) => (
                <IconButton
                  key={direction}
                  id={ids.move(row.id, direction)}
                  label={text(direction === -1 ? 'move_up' : 'move_down')}
                  disabled={disabled || (direction === -1 ? index === 0 : index === count - 1)}
                  onClick={() => onMove(index, direction)}
                >
                  {direction === -1 ? <IconChevronUp /> : <IconChevronDown />}
                </IconButton>
              ))
            : null}
          <IconButton label={text(copy.remove)} disabled={disabled} onClick={() => onRemove(index)}>
            <IconTrash2 />
          </IconButton>
        </div>
      </div>
    </li>
  );
}

interface RuleListProps extends HostProps {
  kind: Kind;
  rows: ViewRow[];
  /** Ids of rows whose match collides with another row's. */
  invalidIds?: ReadonlySet<string>;
  onEdit(id: string, field: Field, value: string): void;
  /** Appends an empty row and returns its id. */
  onAdd(): string;
  onRemove(id: string): void;
  /** Only ordered lists (regex) pass this; order is meaningless for the literal map. */
  onMove?(index: number, direction: Direction): void;
}

function RuleList({
  kind,
  rows,
  invalidIds,
  onEdit,
  onAdd,
  onRemove,
  onMove,
  disabled = false,
  describedBy,
}: RuleListProps) {
  const { t } = useTranslation();
  const uid = useId();
  const root = useRef<HTMLDivElement>(null);
  /** Candidate ids; the first one that exists and is enabled gets focus. */
  const pendingFocus = useRef<string[] | null>(null);
  const copy = COPY[kind];
  const ordered = Boolean(onMove);
  const addId = `${uid}-add`;
  const ids: RowIds = {
    match: (id) => `${uid}-${id}-match`,
    error: (id) => `${uid}-${id}-error`,
    move: (id, direction) => `${uid}-${id}-${direction === -1 ? 'up' : 'down'}`,
  };

  // Runs after every commit; only the handlers below arm the ref.
  // React re-inserting a keyed node drops focus, so it is restored explicitly.
  useEffect(() => {
    const candidates = pendingFocus.current;
    pendingFocus.current = null;
    if (!candidates) return;
    for (const id of candidates) {
      const target = document.getElementById(id);
      if (!target || !root.current?.contains(target)) continue;
      if (target instanceof HTMLButtonElement && target.disabled) continue;
      target.focus();
      return;
    }
  });

  const handleMove = (index: number, direction: Direction) => {
    const row = rows[index];
    // Same button so repeated presses keep moving the rule; at an end it is disabled,
    // so the row's other move button.
    pendingFocus.current = [ids.move(row.id, direction), ids.move(row.id, -direction as Direction)];
    onMove?.(index, direction);
  };

  const handleRemove = (index: number) => {
    const neighbor = rows[index + 1] ?? rows[index - 1];
    pendingFocus.current = [neighbor ? ids.match(neighbor.id) : addId];
    onRemove(rows[index].id);
  };

  const handleAdd = () => {
    pendingFocus.current = [ids.match(onAdd())];
  };

  return (
    <div ref={root} className="@container flex min-w-0 flex-col gap-2">
      {rows.length === 0 ? (
        <p className="text-fg-3">{t(`sensitive_replacements.${copy.empty}`)}</p>
      ) : (
        <>
          <div aria-hidden="true" className="flex gap-2 text-xs text-fg-3 @max-md:hidden">
            {ordered ? <span className="w-5 shrink-0" /> : null}
            <div className={RULE_GRID}>
              <span className="col-span-2">{t(`sensitive_replacements.${copy.header}`)}</span>
              <span>{t('sensitive_replacements.replacement')}</span>
              <span className={ACTIONS_WIDTH[kind]} />
            </div>
          </div>
          <ul className="flex flex-col gap-3 @md:gap-2">
            {rows.map((row, index) => (
              <RuleRow
                key={row.id}
                kind={kind}
                row={row}
                index={index}
                count={rows.length}
                ids={ids}
                invalid={invalidIds?.has(row.id) ?? false}
                ordered={ordered}
                disabled={disabled}
                describedBy={describedBy}
                onEdit={onEdit}
                onRemove={handleRemove}
                onMove={handleMove}
              />
            ))}
          </ul>
        </>
      )}
      <Button
        id={addId}
        variant="secondary"
        size="sm"
        className="self-start"
        disabled={disabled}
        onClick={handleAdd}
      >
        <IconPlus />
        {t(`sensitive_replacements.${copy.add}`)}
      </Button>
    </div>
  );
}

/* ---------- Literal map editor ---------- */

export function LiteralReplacementEditor({
  value,
  onChange,
  ...host
}: LiteralReplacementEditorProps) {
  const sequence = useRef(0);
  const valueKey = wordSignature(value);
  const [draft, setDraft] = useState(() => ({ source: valueKey, rows: toLiteralRows(value) }));
  // Content comparison preserves drafts and DOM identity when parents clone unchanged props.
  // A genuinely external value replaces drafts (e.g. switching the edited provider).
  if (draft.source !== valueKey) {
    setDraft({ source: valueKey, rows: toLiteralRows(value) });
  }
  const update = (rows: LiteralRow[]) => {
    const next = serializeLiteralDraft(rows);
    setDraft({ source: next === null ? draft.source : wordSignature(next), rows });
    if (next !== null) onChange(next);
  };
  const invalidIds = new Set(
    draft.rows
      .filter(
        (row) =>
          row.key !== '' && draft.rows.some((other) => other.id !== row.id && other.key === row.key)
      )
      .map((row) => row.id)
  );

  return (
    <RuleList
      {...host}
      kind="literal"
      rows={draft.rows.map(({ id, key, value: replacement }) => ({
        id,
        match: key,
        replacement,
      }))}
      invalidIds={invalidIds}
      onEdit={(id, field, text) =>
        update(
          draft.rows.map((row) =>
            row.id === id ? { ...row, [field === 'match' ? 'key' : 'value']: text } : row
          )
        )
      }
      onAdd={() => {
        const id = `new-l${sequence.current++}`;
        update([...draft.rows, { id, key: '', value: '' }]);
        return id;
      }}
      onRemove={(id) => update(draft.rows.filter((row) => row.id !== id))}
    />
  );
}

/* ---------- Ordered regex rule editor ---------- */

export function PatternReplacementEditor({
  value,
  onChange,
  ...host
}: PatternReplacementEditorProps) {
  const sequence = useRef(0);
  const valueKey = JSON.stringify(value);
  const [draft, setDraft] = useState(() => ({ source: valueKey, rows: toPatternRows(value) }));
  if (draft.source !== valueKey) {
    setDraft({ source: valueKey, rows: toPatternRows(value) });
  }
  const update = (rows: PatternRow[]) => {
    const next = rows.map(({ pattern, replacement }) => ({ pattern, replacement }));
    setDraft({ source: JSON.stringify(next), rows });
    onChange(next);
  };

  return (
    <RuleList
      {...host}
      kind="pattern"
      rows={draft.rows.map(({ id, pattern, replacement }) => ({
        id,
        match: pattern,
        replacement,
      }))}
      onEdit={(id, field, text) =>
        update(
          draft.rows.map((row) =>
            row.id === id ? { ...row, [field === 'match' ? 'pattern' : 'replacement']: text } : row
          )
        )
      }
      onAdd={() => {
        const id = `new-p${sequence.current++}`;
        update([...draft.rows, { id, pattern: '', replacement: '' }]);
        return id;
      }}
      onRemove={(id) => update(draft.rows.filter((row) => row.id !== id))}
      onMove={(index, direction) => {
        const rows = [...draft.rows];
        [rows[index], rows[index + direction]] = [rows[index + direction], rows[index]];
        update(rows);
      }}
    />
  );
}
