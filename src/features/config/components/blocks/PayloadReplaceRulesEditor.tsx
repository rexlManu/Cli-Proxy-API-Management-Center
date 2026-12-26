import { memo, useEffect, useId, useRef, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ayane/alert';
import { Button } from '@/components/ayane/button';
import { Input } from '@/components/ayane/input';
import { Select } from '@/components/ui/Select';
import { IconChevronDown, IconChevronUp, IconTrash2, IconX } from '@/components/ui/icons';
import { getPayloadReplaceValidationError } from '@/hooks/useVisualConfig';
import {
  isPayloadReplaceRole,
  makeClientId,
  PAYLOAD_REPLACE_ROLES,
  type PayloadReplaceRule,
} from '@/types/visualConfig';
import { AddButton, CodeArea, RuleHeader, RulePart } from './BlockParts';
import { PayloadModelsEditor } from './PayloadModelsEditor';
import { StringListEditor } from './StringListEditor';

type Direction = -1 | 1;

function newRule(id = makeClientId()): PayloadReplaceRule {
  return {
    id,
    models: [],
    target: { role: 'user', all: false, positions: '1' },
    replacements: [{ id: makeClientId(), from: '', to: '' }],
  };
}

function move<T>(items: T[], index: number, direction: Direction): T[] {
  const next = [...items];
  const destination = index + direction;
  if (destination < 0 || destination >= items.length) return next;
  [next[index], next[destination]] = [next[destination], next[index]];
  return next;
}

/** Order + remove cluster. Icon-only at rest so the content, not the chrome, carries the row. */
function RowTools({
  id,
  index,
  length,
  moveDisabled,
  removeDisabled,
  labels,
  removeIcon,
  className,
  onMove,
  onRemove,
}: {
  id: string;
  index: number;
  length: number;
  moveDisabled?: boolean;
  removeDisabled?: boolean;
  labels: { up: string; down: string; remove: string };
  removeIcon: 'trash' | 'x';
  className?: string;
  onMove: (direction: Direction) => void;
  onRemove: () => void;
}) {
  const RemoveIcon = removeIcon === 'trash' ? IconTrash2 : IconX;
  const steps = [
    { direction: -1, label: labels.up, atEnd: index === 0, Icon: IconChevronUp },
    { direction: 1, label: labels.down, atEnd: index === length - 1, Icon: IconChevronDown },
  ] as const;
  return (
    <div className={cn('flex shrink-0 items-center', className)}>
      {steps.map(({ direction, label, atEnd, Icon }) => (
        <Button
          key={direction}
          variant="ghost"
          size="icon"
          data-move={`${id}:${direction}`}
          aria-label={label}
          title={label}
          disabled={moveDisabled || atEnd}
          onClick={() => onMove(direction)}
        >
          <Icon size={16} aria-hidden="true" />
        </Button>
      ))}
      <Button
        variant="ghost"
        size="icon"
        aria-label={labels.remove}
        title={labels.remove}
        disabled={removeDisabled}
        onClick={onRemove}
      >
        <RemoveIcon size={16} aria-hidden="true" />
      </Button>
    </div>
  );
}

/** One of two choices as native radios, drawn as ayane's segmented control. */
function Segment({ label, ...props }: Omit<ComponentProps<'input'>, 'type'> & { label: string }) {
  return (
    <label className="relative flex min-h-6.5 cursor-pointer items-center justify-center rounded-xs px-2.5 text-center text-sm font-medium text-fg-3 transition-colors duration-(--t-base) hover:text-fg-1 has-checked:ay-key has-checked:text-fg-1 has-focus-visible:outline-2 has-focus-visible:outline-focus has-disabled:cursor-not-allowed pointer-coarse:min-h-10">
      <input
        type="radio"
        className="absolute inset-0 cursor-pointer appearance-none disabled:cursor-not-allowed outline-none"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}

/** Position and type, from, arrow, to, tools. Narrow: position and tools share the first line. */
const PAIR =
  'grid grid-cols-[minmax(0,1fr)_auto] gap-2 @2xl:grid-cols-[136px_minmax(0,1fr)_16px_minmax(0,1fr)_auto]';

export const PayloadReplaceRulesEditor = memo(function PayloadReplaceRulesEditor({
  value,
  disabled,
  onChange,
}: {
  value: PayloadReplaceRule[];
  disabled?: boolean;
  onChange: (next: PayloadReplaceRule[]) => void;
}) {
  const { t } = useTranslation();
  const groupName = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<{ id: string; direction: Direction } | null>(null);
  const copy = (key: string) => t(`config_management.visual.payload_replace.${key}`);
  const toolLabels = {
    up: copy('move_up'),
    down: copy('move_down'),
    remove: t('config_management.visual.common.delete'),
  };
  const targetOptions = [
    ...PAYLOAD_REPLACE_ROLES.map((role) => ({ value: role, label: role })),
    { value: 'paths', label: copy('target_paths') },
  ];
  const replacementTypes = [
    { value: 'literal', label: copy('literal') },
    { value: 'regex', label: copy('regex') },
  ];
  const update = (index: number, patch: Partial<PayloadReplaceRule>) =>
    onChange(value.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)));

  // Reordering moves the DOM node and drops focus. Put it back on the same control (or its
  // opposite once the item hits an edge) so repeated keyboard moves need no re-navigation.
  useEffect(() => {
    const pending = pendingFocus.current;
    if (!pending) return;
    pendingFocus.current = null;
    const buttons = Array.from(
      rootRef.current?.querySelectorAll<HTMLButtonElement>('[data-move]') ?? []
    );
    const find = (direction: Direction) =>
      buttons.find((button) => button.dataset.move === `${pending.id}:${direction}`);
    const preferred = find(pending.direction);
    const target =
      preferred && !preferred.disabled ? preferred : find(-pending.direction as Direction);
    if (target && !target.disabled) target.focus();
  });

  return (
    <div ref={rootRef} className="flex flex-col gap-3">
      <p className="max-w-2xl text-xs text-fg-3">{copy('description')}</p>

      {value.length === 0 ? (
        <p className="text-sm text-fg-3">{t('config_management.visual.payload_rules.no_rules')}</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {value.map((rule, ruleIndex) => {
            const error = getPayloadReplaceValidationError(rule);
            // Malformed source may contain data the visual draft cannot represent. Only an
            // explicit reset may discard it; unrelated edits must retain the invalid marker.
            const pathMode = rule.target.paths !== undefined;
            const needsReset =
              Boolean(rule.invalid) || (!pathMode && !isPayloadReplaceRole(rule.target.role));
            const locked = disabled || needsReset;
            const radioName = `${groupName}-${rule.id}`;
            const setAll = (all: boolean) =>
              update(ruleIndex, { target: { ...rule.target, all, positions: all ? '' : '1' } });

            return (
              <li key={rule.id} className="flex flex-col gap-4 ay-row p-3 pt-2">
                <RuleHeader
                  title={`${t('config_management.visual.payload_rules.rule')} ${ruleIndex + 1}`}
                  tools={
                    <RowTools
                      id={rule.id}
                      index={ruleIndex}
                      length={value.length}
                      moveDisabled={disabled}
                      removeDisabled={disabled}
                      labels={toolLabels}
                      removeIcon="trash"
                      onMove={(direction) => {
                        pendingFocus.current = { id: rule.id, direction };
                        onChange(move(value, ruleIndex, direction));
                      }}
                      onRemove={() => onChange(value.filter((_, i) => i !== ruleIndex))}
                    />
                  }
                />

                {error ? (
                  <Alert variant="negative">
                    <AlertTitle className="min-w-0 wrap-anywhere">
                      {t(`config_management.visual.validation.${error}`)}
                    </AlertTitle>
                    {needsReset ? (
                      <>
                        <AlertDescription>{copy('invalid_hint')}</AlertDescription>
                        <AlertAction>
                          <Button
                            size="sm"
                            disabled={disabled}
                            onClick={() =>
                              onChange(
                                value.map((entry, i) =>
                                  i === ruleIndex ? newRule(rule.id) : entry
                                )
                              )
                            }
                          >
                            {copy('reset_invalid')}
                          </Button>
                        </AlertAction>
                      </>
                    ) : null}
                  </Alert>
                ) : null}

                <PayloadModelsEditor
                  value={rule.models}
                  disabled={locked}
                  onChange={(models) => update(ruleIndex, { models })}
                />

                <RulePart label={copy('target')}>
                  <Select
                    className="max-w-full self-start"
                    fullWidth={false}
                    dropdownMinWidth={180}
                    value={pathMode ? 'paths' : rule.target.role}
                    options={targetOptions}
                    placeholder={rule.target.role || '—'}
                    ariaLabel={copy('target_selector')}
                    disabled={locked}
                    onChange={(role) => {
                      const target =
                        role === 'paths'
                          ? { role: '', all: false, positions: '', paths: [''] }
                          : pathMode
                            ? { role, all: false, positions: '1' }
                            : { ...rule.target, role };
                      update(ruleIndex, { target });
                    }}
                  />
                  {pathMode ? (
                    <>
                      <StringListEditor
                        value={rule.target.paths ?? []}
                        inputAriaLabel={copy('target_paths')}
                        placeholder="metadata.description"
                        disabled={locked}
                        onChange={(paths) =>
                          update(ruleIndex, { target: { ...rule.target, paths } })
                        }
                      />
                      <p className="max-w-2xl text-xs text-fg-3">{copy('paths_hint')}</p>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <div
                          role="radiogroup"
                          aria-label={copy('target')}
                          className={cn(
                            'grid grid-cols-2 gap-0.5 rounded-sm ay-inset p-0.5',
                            locked && 'opacity-45'
                          )}
                          data-side={rule.target.all ? 'start' : 'end'}
                        >
                          <Segment
                            label={copy('target_all')}
                            name={radioName}
                            checked={rule.target.all}
                            disabled={locked}
                            onChange={() => setAll(true)}
                          />
                          <Segment
                            label={copy('target_positions')}
                            name={radioName}
                            checked={!rule.target.all}
                            disabled={locked}
                            onChange={() => setAll(false)}
                          />
                        </div>
                        {!rule.target.all && (
                          <Input
                            type="text"
                            className="min-w-24 flex-1 basis-32 @2xl:max-w-48"
                            value={rule.target.positions}
                            placeholder="1, 3"
                            aria-label={copy('target_positions')}
                            aria-describedby={`${radioName}-hint`}
                            autoComplete="off"
                            spellCheck={false}
                            disabled={locked}
                            onChange={(event) =>
                              update(ruleIndex, {
                                target: {
                                  ...rule.target,
                                  all: false,
                                  positions: event.target.value,
                                },
                              })
                            }
                          />
                        )}
                      </div>
                      {!rule.target.all && (
                        <p id={`${radioName}-hint`} className="max-w-2xl text-xs text-fg-3">
                          {copy('target_hint')}
                        </p>
                      )}
                    </>
                  )}
                </RulePart>

                <RulePart label={copy('replacements')}>
                  {rule.replacements.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <div
                        className={cn(PAIR, 'text-xs text-fg-3 @max-2xl:hidden')}
                        aria-hidden="true"
                      >
                        <span />
                        <span>{copy('from_or_pattern')}</span>
                        <span />
                        <span>{copy('to')}</span>
                        <span className="w-22.5 pointer-coarse:w-30" />
                      </div>
                      <ol className="flex flex-col gap-4 @2xl:gap-2">
                        {rule.replacements.map((entry, index) => (
                          <li key={entry.id} className={cn(PAIR, 'items-start')}>
                            <div className="flex h-7.5 items-center gap-2 text-xs text-fg-3 tabular-nums pointer-coarse:h-10">
                              <span aria-hidden="true">{index + 1}</span>
                              <Select
                                size="sm"
                                fullWidth={false}
                                dropdownMinWidth={200}
                                ariaLabel={copy('replacement_type')}
                                value={entry.regex ? 'regex' : 'literal'}
                                options={replacementTypes}
                                disabled={locked}
                                onChange={(type) => {
                                  const regex = type === 'regex' ? true : undefined;
                                  update(ruleIndex, {
                                    replacements: rule.replacements.map((item, i) =>
                                      i === index ? { ...item, regex } : item
                                    ),
                                  });
                                }}
                              />
                            </div>
                            {(['from', 'to'] as const).map((key) => (
                              <label
                                key={key}
                                className={cn(
                                  'min-w-0 @max-2xl:col-span-2 @2xl:row-start-1',
                                  key === 'from' ? '@2xl:col-start-2' : '@2xl:col-start-4'
                                )}
                              >
                                <span
                                  className="mb-1 block text-xs text-fg-3 @2xl:hidden"
                                  aria-hidden="true"
                                >
                                  {copy(key === 'from' && entry.regex ? 'pattern' : key)}
                                </span>
                                <CodeArea
                                  rows={1}
                                  value={entry[key]}
                                  aria-label={copy(key === 'from' && entry.regex ? 'pattern' : key)}
                                  disabled={locked}
                                  autoComplete="off"
                                  onChange={(event) =>
                                    update(ruleIndex, {
                                      replacements: rule.replacements.map((item, i) =>
                                        i === index ? { ...item, [key]: event.target.value } : item
                                      ),
                                    })
                                  }
                                />
                              </label>
                            ))}
                            <span
                              aria-hidden="true"
                              className="col-start-3 row-start-1 grid h-7.5 place-items-center text-fg-3 @max-2xl:hidden pointer-coarse:h-10"
                            >
                              →
                            </span>
                            <RowTools
                              id={entry.id}
                              index={index}
                              length={rule.replacements.length}
                              moveDisabled={locked}
                              removeDisabled={locked}
                              labels={toolLabels}
                              removeIcon="x"
                              className="col-start-2 row-start-1 @2xl:col-start-5"
                              onMove={(direction) => {
                                pendingFocus.current = { id: entry.id, direction };
                                update(ruleIndex, {
                                  replacements: move(rule.replacements, index, direction),
                                });
                              }}
                              onRemove={() =>
                                update(ruleIndex, {
                                  replacements: rule.replacements.filter((_, i) => i !== index),
                                })
                              }
                            />
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                  <AddButton
                    disabled={locked}
                    onClick={() =>
                      update(ruleIndex, {
                        replacements: [
                          ...rule.replacements,
                          { id: makeClientId(), from: '', to: '' },
                        ],
                      })
                    }
                  >
                    {copy('add_replacement')}
                  </AddButton>
                </RulePart>
              </li>
            );
          })}
        </ol>
      )}

      <AddButton disabled={disabled} onClick={() => onChange([...value, newRule()])}>
        {t('config_management.visual.payload_rules.add_rule')}
      </AddButton>
    </div>
  );
});
