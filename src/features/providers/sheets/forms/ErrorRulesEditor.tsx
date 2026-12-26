import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ayane/input';
import { Textarea } from '@/components/ayane/textarea';
import { IconButton } from '@/components/providers/IconButton';
import { Button } from '@/components/ui/Button';
import { IconChevronDown, IconChevronUp, IconPlus, IconTrash2 } from '@/components/ui/icons';
import { Select } from '@/components/ui/Select';
import {
  ERROR_RULE_ACTIONS,
  createErrorMatch,
  createErrorRule,
  isInvalidErrorMatch,
  moveErrorRule,
  validateErrorRule,
  type ErrorRuleDraft,
} from '../../errorRules';
import { FormError } from './FormError';
import { FormField } from './FormField';

export interface ErrorRulesEditorProps {
  rules: ErrorRuleDraft[];
  onChange: (rules: ErrorRuleDraft[]) => void;
  disabled: boolean;
  /**
   * Show the rule-evaluation-order note as a line above the rules. Hosts that already carry it
   * in an InfoTip on their own label (the provider runtime policy) turn it off.
   */
  showOrderHint?: boolean;
  trimMatches?: boolean;
}

const actions: readonly string[] = ERROR_RULE_ACTIONS;
const key = 'providersPage.errorRules';

export function ErrorRulesEditor({
  rules,
  onChange,
  disabled,
  showOrderHint = true,
  trimMatches = false,
}: ErrorRulesEditorProps) {
  const { t } = useTranslation();
  const id = useId();
  const counter = useRef(0);
  const pendingFocus = useRef<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const nextId = () => `${id}-draft-${++counter.current}`;
  const statusId = (ruleId: string) => `${id}-${ruleId}-status`;
  const matchId = (match: string) => `${id}-${match}-value`;

  useEffect(() => {
    if (!pendingFocus.current) return;
    const target = document.getElementById(pendingFocus.current);
    if (target && root.current?.contains(target)) target.focus();
    pendingFocus.current = null;
  }, [rules]);

  const update = (rule: ErrorRuleDraft) => {
    onChange(rules.map((item) => (item.id === rule.id ? rule : item)));
  };

  return (
    <div ref={root} className="@container flex min-w-0 flex-col gap-4">
      {showOrderHint ? <p className="text-xs text-fg-3">{t(`${key}.hint`)}</p> : null}
      {rules.length === 0 ? <p className="text-fg-3">{t(`${key}.empty`)}</p> : null}
      {rules.map((rule, index) => {
        const error = touched.has(rule.id) ? validateErrorRule(rule, trimMatches) : null;
        const errorId = `${id}-${rule.id}-error`;
        const statusError = error === `${key}.invalidStatus`;
        const actionError = error === `${key}.invalidAction`;
        const matchError = error === `${key}.invalidMatch`;
        return (
          <div
            key={rule.id}
            role="group"
            aria-labelledby={`${id}-${rule.id}-title`}
            aria-describedby={error ? errorId : undefined}
            className="flex min-w-0 flex-col gap-3 border-b border-line pb-4"
            onBlur={() => setTouched((previous) => new Set(previous).add(rule.id))}
          >
            <div className="flex items-center justify-between gap-2">
              <span id={`${id}-${rule.id}-title`} className="font-semibold text-fg-1">
                {t(`${key}.rule`, { number: index + 1 })}
              </span>
              <div className="flex">
                {([-1, 1] as const).map((direction) => (
                  <IconButton
                    key={direction}
                    label={t(`${key}.${direction === -1 ? 'moveUp' : 'moveDown'}`)}
                    disabled={
                      disabled || (direction === -1 ? index === 0 : index === rules.length - 1)
                    }
                    onClick={() => {
                      pendingFocus.current = statusId(rule.id);
                      onChange(moveErrorRule(rules, rule.id, direction));
                    }}
                  >
                    {direction === -1 ? <IconChevronUp /> : <IconChevronDown />}
                  </IconButton>
                ))}
                <IconButton
                  label={t(`${key}.removeRule`)}
                  disabled={disabled}
                  onClick={() => {
                    const neighbor = rules[index + 1] ?? rules[index - 1];
                    pendingFocus.current = neighbor ? statusId(neighbor.id) : `${id}-add-rule`;
                    onChange(rules.filter((item) => item.id !== rule.id));
                  }}
                >
                  <IconTrash2 />
                </IconButton>
              </div>
            </div>
            <div className="grid gap-3 @md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <FormField label={t(`${key}.status`)} id={statusId(rule.id)}>
                <Input
                  id={statusId(rule.id)}
                  type="text"
                  inputMode="numeric"
                  value={rule.status}
                  disabled={disabled}
                  aria-invalid={statusError || undefined}
                  aria-describedby={statusError ? errorId : undefined}
                  onChange={(event) => update({ ...rule, status: event.target.value })}
                />
              </FormField>
              <FormField label={t(`${key}.action`)} id={`${id}-${rule.id}-action`}>
                <Select
                  id={`${id}-${rule.id}-action`}
                  ariaLabel={t(`${key}.action`)}
                  value={rule.action}
                  disabled={disabled}
                  ariaInvalid={actionError || undefined}
                  ariaDescribedBy={actionError ? errorId : undefined}
                  options={[
                    { value: '', label: t(`${key}.selectAction`) },
                    ...(rule.action && !actions.includes(rule.action)
                      ? [{ value: rule.action, label: rule.action }]
                      : []),
                    ...actions.map((action) => ({
                      value: action,
                      label: t(`${key}.actions.${action}`),
                    })),
                  ]}
                  onChange={(action) => update({ ...rule, action })}
                />
              </FormField>
            </div>
            {rule.matches.map((match, matchIndex) => (
              <div
                key={match.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-2 gap-y-3 @md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] @max-md:*:first:col-span-2"
              >
                <FormField label={t(`${key}.matchType`)} id={`${id}-${match.id}-kind`}>
                  <Select
                    id={`${id}-${match.id}-kind`}
                    ariaLabel={t(`${key}.matchType`)}
                    value={match.kind}
                    disabled={disabled}
                    options={[
                      { value: 'text', label: t(`${key}.text`) },
                      { value: 'regex', label: t(`${key}.regex`) },
                    ]}
                    onChange={(kind) =>
                      update({
                        ...rule,
                        matches: rule.matches.map((item) =>
                          item.id === match.id ? { ...item, kind: kind as 'text' | 'regex' } : item
                        ),
                      })
                    }
                  />
                </FormField>
                <FormField
                  label={t(`${key}.matchValue`)}
                  id={matchId(match.id)}
                  hint={match.kind === 'regex' ? t(`${key}.regexHint`) : undefined}
                >
                  <Textarea
                    id={matchId(match.id)}
                    className="min-h-7.5 resize-y font-mono pointer-coarse:min-h-10"
                    rows={1}
                    value={match.value}
                    disabled={disabled}
                    spellCheck={false}
                    aria-invalid={(matchError && isInvalidErrorMatch(rule, match)) || undefined}
                    aria-describedby={
                      [
                        match.kind === 'regex' ? `${matchId(match.id)}-hint` : '',
                        matchError && isInvalidErrorMatch(rule, match) ? errorId : '',
                      ]
                        .filter(Boolean)
                        .join(' ') || undefined
                    }
                    onChange={(event) =>
                      update({
                        ...rule,
                        matches: rule.matches.map((item) =>
                          item.id === match.id ? { ...item, value: event.target.value } : item
                        ),
                      })
                    }
                  />
                </FormField>
                <IconButton
                  label={t(`${key}.removeMatch`)}
                  disabled={disabled}
                  onClick={() => {
                    const neighbor = rule.matches[matchIndex + 1] ?? rule.matches[matchIndex - 1];
                    pendingFocus.current = neighbor
                      ? matchId(neighbor.id)
                      : `${id}-${rule.id}-add-match`;
                    update({
                      ...rule,
                      matches: rule.matches.filter((item) => item.id !== match.id),
                    });
                  }}
                >
                  <IconTrash2 />
                </IconButton>
              </div>
            ))}
            <Button
              id={`${id}-${rule.id}-add-match`}
              variant="secondary"
              size="sm"
              className="self-start"
              disabled={disabled}
              onClick={() => {
                const match = createErrorMatch(nextId());
                pendingFocus.current = matchId(match.id);
                update({ ...rule, matches: [...rule.matches, match] });
              }}
            >
              <IconPlus />
              {t(`${key}.addMatch`)}
            </Button>
            {error && (
              <FormError id={errorId} role="status">
                {t(error)}
              </FormError>
            )}
          </div>
        );
      })}
      <Button
        id={`${id}-add-rule`}
        variant="secondary"
        size="sm"
        className="self-start"
        disabled={disabled}
        onClick={() => {
          const rule = createErrorRule(nextId());
          pendingFocus.current = statusId(rule.id);
          onChange([...rules, rule]);
        }}
      >
        <IconPlus />
        {t(`${key}.addRule`)}
      </Button>
    </div>
  );
}
