import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ayane/badge';
import { Input } from '@/components/ayane/input';
import { IconButton } from '@/components/providers/IconButton';
import { Button } from '@/components/ui/Button';
import { IconChevronDown, IconPlus, IconX } from '@/components/ui/icons';
import { maskApiKey } from '@/utils/format';
import { MAX_CREDENTIAL_WEIGHT } from '@/utils/credentialWeight';
import type { ApiKeyEntryInput } from '../../types';
import type { ConnectivityState, ConnectivityStatus } from './useConnectivityTest';
import { ConnectivityStatusIcon } from './ConnectivityStatusIcon';
import { FormError } from './FormError';
import { FieldRow, FormField } from './FormField';
import { SecretInput } from './SecretInput';

const COLLAPSED_LIMIT = 10;

const idleStatus: ConnectivityStatus = { state: 'idle' as ConnectivityState, message: '' };

const isBlankEntry = (entry: ApiKeyEntryInput): boolean =>
  !entry.apiKey.trim() && !entry.existingApiKey?.trim();

interface ApiKeyEntriesEditorProps {
  entries: ApiKeyEntryInput[];
  removeDisabled: boolean;
  mutating: boolean;
  statuses: ConnectivityStatus[];
  isTestingAny: boolean;
  onUpdate: (idx: number, patch: Partial<ApiKeyEntryInput>) => void;
  /** Appends a new blank entry and returns its index. */
  onAdd: () => number;
  onRemove: (idx: number) => void;
  onTest: (idx: number) => void;
  onTestAll: () => void;
}

export function ApiKeyEntriesEditor({
  entries,
  removeDisabled,
  mutating,
  statuses,
  isTestingAny,
  onUpdate,
  onAdd,
  onRemove,
  onTest,
  onTestAll,
}: ApiKeyEntriesEditorProps) {
  const { t } = useTranslation();
  const fid = useId();
  const [expandedIdx, setExpandedIdx] = useState<number | null>(() =>
    entries.length === 1 && isBlankEntry(entries[0]) ? 0 : null
  );
  const [showAll, setShowAll] = useState(false);

  const handleAdd = () => {
    const idx = onAdd();
    setExpandedIdx(idx);
  };

  const handleRemove = (removeIdx: number) => {
    setExpandedIdx((prev) => {
      if (prev === null || prev === removeIdx) return null;
      return prev > removeIdx ? prev - 1 : prev;
    });
    onRemove(removeIdx);
  };

  // Newest entries first, matching the append-on-add order.
  const reversed = entries.map((entry, idx) => ({ entry, idx })).reverse();
  const visible = showAll ? reversed : reversed.slice(0, COLLAPSED_LIMIT);

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="secondary" size="sm" disabled={mutating} onClick={handleAdd}>
          <IconPlus />
          {t('providersPage.form.addApiKeyEntry')}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={mutating}
          loading={isTestingAny}
          onClick={onTestAll}
        >
          {t('providersPage.connectivity.testAll')}
        </Button>
      </div>
      <ul className="flex flex-col divide-y divide-line ay-row">
        {visible.map(({ entry, idx }) => {
          const status = statuses[idx] ?? idleStatus;
          const expanded = expandedIdx === idx;
          const summaryKey = entry.apiKey.trim() || entry.existingApiKey?.trim() || '';
          const label = t('providersPage.form.apiKeyEntry', { index: idx + 1 });
          const toggle = () => setExpandedIdx(expanded ? null : idx);
          return (
            <li key={idx} className="flex min-w-0 flex-col">
              <div className="flex min-h-11 items-center gap-1 pr-1.5 pl-3">
                <button
                  type="button"
                  className="flex min-h-10 min-w-0 flex-1 flex-wrap items-center gap-x-3 text-left"
                  aria-expanded={expanded}
                  onClick={toggle}
                >
                  <span className="font-medium text-fg-1">{label}</span>
                  <span className="truncate font-mono text-xs text-fg-3">
                    {summaryKey ? maskApiKey(summaryKey) : t('providersPage.status.notConfigured')}
                  </span>
                  {entry.proxyUrl.trim() ? (
                    <Badge title={entry.proxyUrl}>{t('providersPage.form.proxyBadge')}</Badge>
                  ) : null}
                </button>
                <ConnectivityStatusIcon state={status.state} />
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={mutating || status.state === 'loading'}
                  onClick={() => onTest(idx)}
                >
                  {t('providersPage.connectivity.test')}
                </Button>
                <IconButton
                  label={expanded ? t('common.collapse') : t('common.expand')}
                  onClick={toggle}
                  aria-expanded={expanded}
                >
                  <IconChevronDown className={expanded ? 'rotate-180' : undefined} />
                </IconButton>
                <IconButton
                  label={t('providersPage.actions.delete')}
                  disabled={mutating || removeDisabled}
                  onClick={() => handleRemove(idx)}
                >
                  <IconX />
                </IconButton>
              </div>
              {status.state === 'error' ? (
                <div className="px-3 pb-3">
                  <FormError role="status">{status.message}</FormError>
                </div>
              ) : null}
              {expanded ? (
                <div className="flex min-w-0 flex-col gap-4 px-3 pt-1 pb-4">
                  <FormField label={t('providersPage.form.apiKey')} id={`${fid}-${idx}-key`}>
                    <SecretInput
                      id={`${fid}-${idx}-key`}
                      value={entry.apiKey}
                      disabled={mutating}
                      placeholder={t(
                        entry.existingApiKey
                          ? 'providersPage.form.apiKeyEditPlaceholder'
                          : 'providersPage.form.apiKeyCreatePlaceholder'
                      )}
                      onChange={(apiKey) => onUpdate(idx, { apiKey })}
                    />
                  </FormField>
                  <FieldRow>
                    <FormField label={t('providersPage.form.proxyUrl')} id={`${fid}-${idx}-proxy`}>
                      <Input
                        id={`${fid}-${idx}-proxy`}
                        value={entry.proxyUrl}
                        onChange={(e) => onUpdate(idx, { proxyUrl: e.target.value })}
                        disabled={mutating}
                        placeholder="http://127.0.0.1:7890"
                      />
                    </FormField>
                    <FormField
                      label={t('providersPage.form.weight')}
                      id={`${fid}-${idx}-weight`}
                      hint={t('providersPage.form.weightHint')}
                    >
                      <Input
                        id={`${fid}-${idx}-weight`}
                        aria-describedby={`${fid}-${idx}-weight-hint`}
                        type="number"
                        step="1"
                        max={MAX_CREDENTIAL_WEIGHT}
                        value={entry.weight ?? ''}
                        onChange={(e) =>
                          onUpdate(idx, {
                            weight: e.target.value === '' ? undefined : Number(e.target.value),
                          })
                        }
                        disabled={mutating}
                        placeholder="1"
                      />
                    </FormField>
                  </FieldRow>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {entries.length > COLLAPSED_LIMIT ? (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll
            ? t('providersPage.form.showFewerEntries')
            : t('providersPage.form.showAllEntries', { count: entries.length })}
        </Button>
      ) : null}
    </div>
  );
}
