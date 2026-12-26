import { useCallback, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Spinner } from '@/components/ayane/spinner';
import { Textarea } from '@/components/ayane/textarea';
import { IconAlertTriangle, IconChevronDown } from '@/components/ui/icons';
import { Button } from '@/components/ui/Button';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { ExcludedModelChipRow, ExcludedModelRuleChip } from './ExcludedModelRuleChip';
import { ExcludedModelsPanel, type ExcludedModelCandidate } from './ExcludedModelsPanel';
import {
  formatExcludedRulesText,
  getModelExclusionState,
  matchedModelsByRule,
  normalizeExcludedRules,
  replaceCustomExcludedRules,
  type RuleEditorDraft,
  currentRuleEditorDraft,
  splitExcludedRules,
  summarizeExclusion,
  toggleExcludedRule,
} from './excludedModelRules';

export type { ExcludedModelCandidate };

export type ExcludedModelsCatalogState = 'ready' | 'loading' | 'unavailable' | 'error';

/** 派生 chip 的上限——超过这个数就只报总数，否则 chip 行会淹没整个字段。 */
const DERIVED_CHIP_LIMIT = 8;

export interface ExcludedModelsPickerProps {
  /** 规范的规则列表。调用方内部存文本/Set 都行，在边界上适配一次即可。 */
  value: readonly string[];
  onChange: (next: string[]) => void;

  candidates: readonly ExcludedModelCandidate[];
  catalogState?: ExcludedModelsCatalogState;
  onRetryCatalog?: () => void;

  /** 真实禁用（未连接 / 保存中）。**绝不要**因为目录为空就传 true。 */
  disabled?: boolean;

  /** picker 不得读写、也不许用户输入的规则。provider 表单传 `['*']`。 */
  reservedRules?: readonly string[];
  reservedRuleMessage?: string;

  /** 关掉通配符规则编辑器。 */
  showRuleEditor?: boolean;

  labelledBy?: string;
}

export function ExcludedModelsPicker({
  value,
  onChange,
  candidates,
  catalogState = 'ready',
  onRetryCatalog,
  disabled = false,
  reservedRules,
  reservedRuleMessage,
  showRuleEditor = true,
  labelledBy,
}: ExcludedModelsPickerProps) {
  const { t } = useTranslation();
  const baseId = useId();
  const panelId = `${baseId}-panel`;
  const listboxId = `${baseId}-listbox`;
  const [open, setOpen] = useState(false);
  const [ruleDraft, setRuleDraft] = useState<RuleEditorDraft | null>(null);
  const [reservedHit, setReservedHit] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const reservedKeys = useMemo(
    () => new Set((reservedRules ?? []).map((rule) => rule.trim().toLowerCase())),
    [reservedRules]
  );

  /**
   * 保留规则在**入口**就被剥掉，因此 picker 内部从不见到它，也就不可能把它写回去。
   * provider 表单的 `'*'`（= 已停用）由 disabled 开关独占，排除面无权触碰。
   */
  const rules = useMemo(
    () =>
      normalizeExcludedRules(value).filter((rule) => !reservedKeys.has(rule.trim().toLowerCase())),
    [reservedKeys, value]
  );

  const editing = currentRuleEditorDraft(ruleDraft, rules);
  if (ruleDraft && !editing) setRuleDraft(null);

  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const stats = useMemo(() => summarizeExclusion(rules, candidateIds), [candidateIds, rules]);
  const { exactRules, unknownRules, customRules } = useMemo(
    () => splitExcludedRules(rules, candidateIds),
    [candidateIds, rules]
  );

  const commit = useCallback(
    (next: readonly string[]) => {
      // 出口再滤一次保留规则：纵深防御，规则编辑器里手打的 `*` 到不了调用方。
      const published = next.filter((rule) => !reservedKeys.has(rule.trim().toLowerCase()));
      onChange(published);
      return published;
    },
    [onChange, reservedKeys]
  );

  const hasCatalog = catalogState === 'ready' && candidates.length > 0;

  /** 通配符派生出的模型（排除掉已显式勾选的，那些走实线 chip）。 */
  const derivedModels = useMemo(() => {
    if (!hasCatalog) return [];
    const out: Array<{ id: string; rule: string }> = [];
    candidateIds.forEach((id) => {
      const state = getModelExclusionState(rules, id);
      if (state.state === 'excluded' && state.by === 'wildcard') out.push({ id, rule: state.rule });
    });
    return out;
  }, [candidateIds, hasCatalog, rules]);

  const ruleSummaries = useMemo(
    () => (hasCatalog ? matchedModelsByRule(customRules, candidateIds) : []),
    [candidateIds, customRules, hasCatalog]
  );

  const handleToggle = (modelId: string, excluded: boolean) =>
    commit(toggleExcludedRule(rules, modelId, excluded));

  const handleSelectAll = () => commit(normalizeExcludedRules([...rules, ...candidateIds]));

  /** 只清精确勾选，通配符规则留给它自己的编辑器——否则一次点击会抹掉用户手写的规则。 */
  const handleClear = () => commit(customRules);

  const handleRuleEditorChange = (text: string) => {
    const typedReserved = text
      .split(/\r?\n/)
      .some((line) => reservedKeys.has(line.trim().toLowerCase()));
    // Merge against the selection before typing, not exact matches from the previous keystroke.
    const baseRules = editing?.baseRules ?? rules;
    const baseCandidates = editing?.baseCandidates ?? candidateIds;
    const published = commit(replaceCustomExcludedRules(baseRules, baseCandidates, text));
    setRuleDraft({ text, baseRules, baseCandidates, published });
    setReservedHit(typedReserved);
  };

  const dismissPanel = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }, []);

  const summaryText = () => {
    if (catalogState === 'loading') return t('excluded_models.catalog_loading');
    if (hasCatalog) {
      if (stats.excluded === 0 && rules.length === 0) return t('excluded_models.trigger_empty');
      return t('excluded_models.trigger_summary', {
        excluded: stats.excluded,
        available: stats.available,
      });
    }
    // 无目录：只能诚实地报规则条数，不能假装知道「还剩几个可用」。
    if (rules.length === 0) return t('excluded_models.trigger_empty');
    return t('excluded_models.trigger_summary_rules', { n: rules.length });
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <button
        ref={triggerRef}
        type="button"
        className="relative flex h-9 w-full items-center justify-between gap-2 overflow-hidden rounded-sm border border-line-2 bg-well px-2.5 text-left text-fg-1 shadow-inset transition-colors duration-(--t-base) ease-ui hover:border-line-3 disabled:pointer-events-none disabled:opacity-45 pointer-coarse:h-10"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault();
            setOpen(true);
          } else if (event.key === 'Escape' && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          }
        }}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-labelledby={labelledBy}
        disabled={disabled}
      >
        <span className="flex min-w-0 items-center gap-2">
          {catalogState === 'loading' ? <Spinner size="sm" aria-hidden /> : null}
          <span className="truncate">{summaryText()}</span>
        </span>
        <IconChevronDown
          size={14}
          aria-hidden="true"
          className={cn('shrink-0 text-fg-3', open && 'rotate-180')}
        />
        {hasCatalog ? (
          <span
            className="absolute inset-x-0 bottom-0 h-0.5"
            role="img"
            aria-label={t('excluded_models.meter_aria', {
              excluded: stats.excluded,
              total: stats.total,
            })}
          >
            <span
              className="block h-full bg-fg-3 transition-[width] duration-(--t-slow) ease-ui"
              style={{ width: `${stats.total ? (stats.excluded / stats.total) * 100 : 0}%` }}
            />
          </span>
        ) : null}
      </button>

      {open ? (
        <div id={panelId}>
          {catalogState === 'ready' || candidates.length > 0 ? (
            <ExcludedModelsPanel
              rules={rules}
              candidates={candidates}
              stats={stats}
              onToggle={handleToggle}
              onSelectAll={handleSelectAll}
              onClear={handleClear}
              disabled={disabled}
              listboxId={listboxId}
              onDismiss={dismissPanel}
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 text-fg-3">
              <span>
                {catalogState === 'loading'
                  ? t('excluded_models.catalog_loading')
                  : catalogState === 'error'
                    ? t('excluded_models.catalog_error')
                    : t('excluded_models.catalog_unavailable')}
              </span>
              {onRetryCatalog && catalogState !== 'loading' ? (
                <Button variant="secondary" size="sm" onClick={onRetryCatalog}>
                  {t('common.try_again')}
                </Button>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {exactRules.length > 0 || derivedModels.length > 0 || unknownRules.length > 0 ? (
        <ExcludedModelChipRow>
          {exactRules.map((rule) => (
            <ExcludedModelRuleChip
              key={`exact-${rule.toLowerCase()}`}
              label={rule}
              variant="exact"
              onRemove={() => commit(toggleExcludedRule(rules, rule, false))}
              removeAriaLabel={t('excluded_models.chip_remove', { rule })}
              disabled={disabled}
            />
          ))}
          {derivedModels.slice(0, DERIVED_CHIP_LIMIT).map((item) => (
            <ExcludedModelRuleChip
              key={`derived-${item.id.toLowerCase()}`}
              label={item.id}
              variant="wildcard"
              detail={item.rule}
              title={t('excluded_models.wildcard_reason', { rule: item.rule })}
            />
          ))}
          {derivedModels.length > DERIVED_CHIP_LIMIT ? (
            <span className="self-center text-xs text-fg-3">
              {t('excluded_models.chips_more', { n: derivedModels.length - DERIVED_CHIP_LIMIT })}
            </span>
          ) : null}
          {unknownRules.map((rule) => (
            <ExcludedModelRuleChip
              key={`unknown-${rule.toLowerCase()}`}
              label={rule}
              variant="unknown"
              detail={t('excluded_models.badge_unknown')}
              onRemove={() => commit(toggleExcludedRule(rules, rule, false))}
              removeAriaLabel={t('excluded_models.chip_remove', { rule })}
              disabled={disabled}
            />
          ))}
        </ExcludedModelChipRow>
      ) : null}

      {showRuleEditor ? (
        <div className="mt-1 flex flex-col gap-1.5">
          {/* 通配语义（* 与大小写）收进提示；textarea 仍由说明副本描述。 */}
          <FieldLabel
            htmlFor={`${baseId}-rules`}
            label={t('excluded_models.rules_label')}
            hint={t('excluded_models.rules_hint')}
            hintId={`${baseId}-rules-hint`}
          />
          <div className="font-mono">
            <Textarea
              id={`${baseId}-rules`}
              aria-describedby={`${baseId}-rules-hint`}
              value={editing?.text ?? formatExcludedRulesText(customRules)}
              onBlur={() => setRuleDraft(null)}
              placeholder={t('excluded_models.rules_placeholder')}
              rows={3}
              disabled={disabled}
              spellCheck={false}
              onChange={(event) => handleRuleEditorChange(event.target.value)}
            />
          </div>

          {reservedHit ? (
            <p className="flex items-center gap-1.5 text-xs text-warn">
              <IconAlertTriangle size={12} aria-hidden="true" className="shrink-0" />
              {reservedRuleMessage ?? t('excluded_models.rules_reserved')}
            </p>
          ) : null}

          {ruleSummaries.length > 0 ? (
            <ul className="flex flex-col gap-1 text-xs text-fg-3">
              {ruleSummaries.map((summary) => (
                <li
                  key={summary.rule.toLowerCase()}
                  className={cn('flex flex-wrap gap-x-2', summary.matchCount === 0 && 'text-warn')}
                >
                  <code className="font-mono wrap-anywhere text-fg-2">{summary.rule}</code>
                  {summary.matchCount === 0
                    ? t('excluded_models.rules_match_none')
                    : t('excluded_models.rules_match_count', { n: summary.matchCount })}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
