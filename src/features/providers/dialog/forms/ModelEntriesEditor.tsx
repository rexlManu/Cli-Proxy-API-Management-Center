import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ayane/badge';
import { Input } from '@/components/ayane/input';
import { IconButton } from '@/components/providers/IconButton';
import { Button } from '@/components/ui/Button';
import { IconChevronDown, IconPlus, IconX } from '@/components/ui/icons';
import { CheckboxField, SwitchList } from './CheckboxField';
import { ModelAdvancedFields } from './ModelAdvancedFields';
import type { ModelEntryInput, ProviderBrand } from '../../types';
import { FormField } from './FormField';

const COLLAPSED_LIMIT = 10;

interface ModelEntriesEditorProps {
  models: ModelEntryInput[];
  /** Restrict advanced controls to the OAuthModelAlias contract. */
  oauthAliasOnly?: boolean;
  providerBrand?: ProviderBrand;
  /** Only OpenAI-compatible entries can expose the image-generation capability. */
  supportsImage: boolean;
  /** Every backend provider model can override its thinking capability. */
  supportsThinking: boolean;
  mutating: boolean;
  removeDisabled: boolean;
  onUpdate: (idx: number, patch: Partial<ModelEntryInput>) => void;
  onAdd: () => void;
  onRemove: (idx: number) => void;
}

/**
 * Model rows: upstream name and alias inline, everything else one disclosure deeper.
 * Capability badges summarise a collapsed row so it can stay collapsed.
 */
export function ModelEntriesEditor({
  models,
  oauthAliasOnly = false,
  providerBrand = 'gemini',
  supportsImage,
  supportsThinking,
  mutating,
  removeDisabled,
  onUpdate,
  onAdd,
  onRemove,
}: ModelEntriesEditorProps) {
  const { t } = useTranslation();
  const id = useId();
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);

  const handleAdd = () => {
    // New rows are appended; make sure the truncated list doesn't hide them.
    if (!showAll && models.length >= COLLAPSED_LIMIT) setShowAll(true);
    onAdd();
  };

  const handleRemove = (removeIdx: number) => {
    setExpandedIdx((prev) => {
      if (prev === null || prev === removeIdx) return null;
      return prev > removeIdx ? prev - 1 : prev;
    });
    onRemove(removeIdx);
  };

  const visible = showAll ? models : models.slice(0, COLLAPSED_LIMIT);
  const aliasLabel = t(
    oauthAliasOnly ? 'auth_files.policy_alias_name' : 'providersPage.modelOptions.modelAlias'
  );

  return (
    <div className="@container flex min-w-0 flex-col gap-3 @md:gap-2">
      {visible.map((entry, idx) => {
        const expanded = expandedIdx === idx;
        const hasThinking = entry.thinkingEnabled ?? Boolean(entry.thinkingJson?.trim());
        // A folded row names what its hidden settings switch on.
        const badges =
          expanded || oauthAliasOnly
            ? []
            : [
                supportsImage && entry.image === true && t('providersPage.form.modelBadgeImage'),
                supportsThinking && hasThinking && t('providersPage.form.modelBadgeThinking'),
              ].filter((badge) => badge !== false);
        return (
          <div key={idx} className="flex min-w-0 flex-col">
            {/* Narrow forms put the alias below the name. */}
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 @md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <Input
                placeholder={t('providersPage.modelOptions.modelName')}
                aria-label={t('providersPage.modelOptions.modelName')}
                value={entry.name}
                onChange={(e) => onUpdate(idx, { name: e.target.value })}
                disabled={mutating}
              />
              <Input
                placeholder={aliasLabel}
                aria-label={aliasLabel}
                required={oauthAliasOnly}
                value={entry.alias ?? ''}
                onChange={(e) => onUpdate(idx, { alias: e.target.value })}
                disabled={mutating}
                className="@max-md:row-start-2"
              />
              <div className="flex items-center justify-end">
                <IconButton
                  label={expanded ? t('common.collapse') : t('common.expand')}
                  onClick={() => setExpandedIdx(expanded ? null : idx)}
                  aria-expanded={expanded}
                  disabled={mutating}
                >
                  <IconChevronDown className={expanded ? 'rotate-180' : undefined} />
                </IconButton>
                <IconButton
                  label={t('providersPage.modelOptions.removeModel')}
                  disabled={mutating || removeDisabled}
                  onClick={() => handleRemove(idx)}
                >
                  <IconX />
                </IconButton>
              </div>
            </div>
            {badges.length > 0 ? (
              <div className="mt-1.5 flex gap-1.5">
                {badges.map((badge) => (
                  <Badge key={badge}>{badge}</Badge>
                ))}
              </div>
            ) : null}
            {expanded ? (
              <div className="my-3 flex min-w-0 flex-col gap-4 border-l border-line-2 pl-4">
                {!oauthAliasOnly && supportsImage ? (
                  <CheckboxField
                    label={t('providersPage.form.modelImage')}
                    hint={t('providersPage.form.modelImageHint')}
                    checked={entry.image === true}
                    disabled={mutating}
                    onChange={(checked) => onUpdate(idx, { image: checked })}
                  />
                ) : null}
                {oauthAliasOnly ? (
                  <>
                    <FormField
                      label={t('auth_files.policy_alias_display_name')}
                      id={`${id}-display-name`}
                    >
                      <Input
                        id={`${id}-display-name`}
                        value={entry.displayName ?? ''}
                        disabled={mutating}
                        onChange={(event) => onUpdate(idx, { displayName: event.target.value })}
                      />
                    </FormField>
                    <SwitchList>
                      <CheckboxField
                        label={t('auth_files.policy_alias_fork')}
                        checked={entry.fork === true}
                        disabled={mutating}
                        onChange={(fork) => onUpdate(idx, { fork })}
                      />
                      <CheckboxField
                        label={t('auth_files.policy_alias_force_mapping')}
                        checked={entry.forceMapping === true}
                        disabled={mutating}
                        onChange={(forceMapping) => onUpdate(idx, { forceMapping })}
                      />
                    </SwitchList>
                  </>
                ) : (
                  <ModelAdvancedFields
                    entry={entry}
                    providerBrand={providerBrand}
                    disabled={mutating}
                    supportsThinking={supportsThinking}
                    onUpdate={(patch) => onUpdate(idx, patch)}
                  />
                )}
              </div>
            ) : null}
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" disabled={mutating} onClick={handleAdd}>
          <IconPlus />
          {t('providersPage.form.addModel')}
        </Button>
        {models.length > COLLAPSED_LIMIT ? (
          <Button variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
            {showAll
              ? t('providersPage.form.showFewerEntries')
              : t('providersPage.form.showAllEntries', { count: models.length })}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
