import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { ArrowRightIcon } from 'lucide-react';
import { Button as AyaneButton } from '@/components/ayane/button';
import { FieldError, FieldGroup } from '@/components/ayane/field';
import { Input } from '@/components/ayane/input';
import { AutocompleteInput } from '@/components/ui/AutocompleteInput';
import { Button } from '@/components/ui/Button';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { IconPlus, IconX } from '@/components/ui/icons';
import type { AuthFileModelItem } from '../constants';
import type { AliasDraftEntry, AliasRowIssue } from './draft';
import { RuleGroup } from './RuleGroup';
import type { ProviderCatalogState } from './useModelRulesData';

/** Source model, arrow, alias, keep original, remove. On phones the parts stack. */
const COLUMNS =
  'grid items-center gap-x-2 md:grid-cols-[minmax(0,1fr)_1rem_minmax(0,1fr)_6rem_auto]';

type RowPatch = Partial<Pick<AliasDraftEntry, 'name' | 'alias' | 'fork'>>;

type AliasLedgerRowProps = {
  entry: AliasDraftEntry;
  index: number;
  options: { value: string; label?: string }[];
  issue?: AliasRowIssue;
  disabled: boolean;
  onChange: (patch: RowPatch) => void;
  onRemove: () => void;
};

const ISSUE_KEYS: Record<AliasRowIssue, string> = {
  incomplete: 'model_rules.row_incomplete',
  same: 'model_rules.row_same',
  duplicate: 'oauth_model_alias.duplicate_alias',
};

/**
 * 一条映射 = 一行：源模型 → 别名 · 保留原名 · 删除。
 * 列头已经说明了每一格是什么，所以行内标签只留给读屏（视觉隐藏、关联不丢）。
 */
export function AliasLedgerRow({
  entry,
  index,
  options,
  issue,
  disabled,
  onChange,
  onRemove,
}: AliasLedgerRowProps) {
  const { t } = useTranslation();
  const id = useId();
  const issueId = `${id}-issue`;
  const number = index + 1;

  return (
    <div
      className={cn(COLUMNS, 'grid-cols-[minmax(0,1fr)_auto] gap-y-2')}
      role="group"
      aria-label={t('oauth_model_alias.mapping_row', { number })}
      aria-describedby={issue ? issueId : undefined}
    >
      <div className="min-w-0 font-mono max-md:col-span-2">
        {/* The column heading says it; the label stays for screen readers. */}
        <label htmlFor={`${id}-source`} className="sr-only">
          {t('oauth_model_alias.alias_name_placeholder')}
        </label>
        <AutocompleteInput
          id={`${id}-source`}
          placeholder={t('oauth_model_alias.alias_name_placeholder')}
          value={entry.name}
          onChange={(value) => onChange({ name: value })}
          disabled={disabled}
          options={options}
        />
      </div>
      <ArrowRightIcon
        className="size-3.5 justify-self-center text-fg-3 max-md:hidden"
        aria-hidden
      />
      <div className="min-w-0 font-mono max-md:col-span-2">
        <label htmlFor={`${id}-alias`} className="sr-only">
          {t('oauth_model_alias.alias_placeholder')}
        </label>
        <Input
          id={`${id}-alias`}
          placeholder={t('oauth_model_alias.alias_placeholder')}
          value={entry.alias}
          onChange={(event) => onChange({ alias: event.target.value })}
          disabled={disabled}
          aria-invalid={issue ? true : undefined}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
        />
      </div>
      <div className="flex md:justify-center">
        <ToggleSwitch
          ariaLabel={t('oauth_model_alias.alias_fork_label')}
          label={<span className="md:hidden">{t('oauth_model_alias.alias_fork_label')}</span>}
          labelPosition="left"
          checked={Boolean(entry.fork)}
          onChange={(value) => onChange({ fork: value })}
          disabled={disabled}
        />
      </div>
      <AyaneButton
        variant="ghost"
        size="icon"
        onClick={onRemove}
        disabled={disabled}
        title={t('oauth_model_alias.remove_mapping', { number })}
        aria-label={t('oauth_model_alias.remove_mapping', { number })}
      >
        <IconX aria-hidden="true" />
      </AyaneButton>
      {issue ? (
        <FieldError id={issueId} className="col-span-full">
          {t(ISSUE_KEYS[issue])}
        </FieldError>
      ) : null}
    </div>
  );
}

export type AliasLedgerGroup = {
  provider: string;
  label: string;
  entries: AliasDraftEntry[];
  /** 搜索命中的行；未搜索时等于 entries。 */
  visibleEntries: AliasDraftEntry[];
  issues: Record<string, AliasRowIssue>;
  mappingCount: number;
  dirty: boolean;
  models: AuthFileModelItem[];
  catalogState: ProviderCatalogState | undefined;
};

export type AliasLedgerProps = {
  groups: readonly AliasLedgerGroup[];
  /** 聚焦单个 provider 时显示目录提示。 */
  focused: boolean;
  disabled: boolean;
  onChangeRow: (provider: string, id: string, patch: RowPatch) => void;
  onAddRow: (provider: string) => void;
  onRemoveRow: (provider: string, id: string) => void;
  onClearProvider: (provider: string) => void;
};

export function AliasLedger({
  groups,
  focused,
  disabled,
  onChangeRow,
  onAddRow,
  onRemoveRow,
  onClearProvider,
}: AliasLedgerProps) {
  const { t } = useTranslation();

  return (
    <>
      {groups.map((group) => {
        const options = group.models.map((model) => ({
          value: model.id,
          label:
            model.display_name && model.display_name !== model.id ? model.display_name : undefined,
        }));
        const catalogHint =
          group.catalogState === 'loading'
            ? t('oauth_model_alias.model_source_loading')
            : group.catalogState === 'ready'
              ? t('oauth_model_alias.model_source_loaded', { count: group.models.length })
              : group.catalogState
                ? t('oauth_model_alias.model_source_unsupported')
                : '';

        return (
          <RuleGroup
            key={group.provider}
            provider={group.provider}
            label={group.label}
            summary={
              group.mappingCount > 0
                ? t('model_rules.meta_mappings', { count: group.mappingCount })
                : undefined
            }
            dirty={group.dirty}
            dirtyLabel={t('model_rules.unsaved_mark')}
            actions={
              group.mappingCount > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onClearProvider(group.provider)}
                  disabled={disabled}
                >
                  {t('model_rules.clear_provider')}
                </Button>
              ) : null
            }
          >
            <FieldGroup className="gap-2 max-md:gap-6">
              {group.visibleEntries.length > 0 ? (
                <div className={cn(COLUMNS, 'text-xs text-fg-3 max-md:hidden')} aria-hidden="true">
                  <span>{t('oauth_model_alias.diagram_source_models')}</span>
                  <span />
                  <span>{t('oauth_model_alias.diagram_aliases')}</span>
                  <span className="text-center">{t('oauth_model_alias.alias_fork_label')}</span>
                  <span className="w-7.5" />
                </div>
              ) : null}
              {group.visibleEntries.map((entry) => (
                <AliasLedgerRow
                  key={entry.id}
                  entry={entry}
                  index={group.entries.indexOf(entry)}
                  options={options}
                  issue={group.issues[entry.id]}
                  disabled={disabled}
                  onChange={(patch) => onChangeRow(group.provider, entry.id, patch)}
                  onRemove={() => onRemoveRow(group.provider, entry.id)}
                />
              ))}
            </FieldGroup>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onAddRow(group.provider)}
                disabled={disabled}
              >
                <IconPlus aria-hidden="true" />
                {t('oauth_model_alias.add_alias')}
              </Button>
              {focused && catalogHint ? (
                <p className="min-w-0 flex-1 basis-72 text-xs text-fg-3">{catalogHint}</p>
              ) : null}
            </div>
          </RuleGroup>
        );
      })}
    </>
  );
}
