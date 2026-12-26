import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Badge } from '@/components/ayane/badge';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import type { ProviderEntry } from '../resourceView';
import { BrandLogo } from './BrandLogo';

interface ProviderRowProps {
  entry: ProviderEntry;
  disableMutations: boolean;
  onEdit: () => void;
  onDetails: () => void;
  onDelete: () => void;
  onToggle: (enabled: boolean) => void;
}

const CLAUDE_DEFAULT_ENDPOINT = 'https://api.anthropic.com';
/** Below this share of successful requests a row says so. Healthy rows stay quiet. */
const HEALTHY_RATE = 90;

export function ProviderRow({
  entry,
  disableMutations,
  onEdit,
  onDetails,
  onDelete,
  onToggle,
}: ProviderRowProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const { keyCount, activeKeyCount, enabled } = entry;
  const type = t(`providersPage.providerNames.${entry.brand}`);
  const recent = entry.usage?.statusData;
  const failing =
    recent !== undefined && recent.totalFailure > 0 && recent.successRate < HEALTHY_RATE;

  return (
    <div
      role="listitem"
      aria-labelledby={titleId}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1.5 px-4 py-2.5 @4xl:min-h-15 @4xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,0.5fr)_minmax(0,0.5fr)_auto]"
    >
      <div className="flex min-w-0 items-center gap-3">
        <BrandLogo brand={entry.brand} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <button
              id={titleId}
              type="button"
              disabled={disableMutations}
              onClick={onEdit}
              className={cn(
                'min-w-0 text-left wrap-anywhere hover:not-disabled:text-brand-hi pointer-coarse:min-h-10',
                !enabled && 'text-fg-3'
              )}
            >
              {entry.title}
            </button>
            {failing ? (
              <Badge variant="negative">
                {t('providersPage.row.failing', {
                  failed: recent.totalFailure,
                  total: recent.totalFailure + recent.totalSuccess,
                })}
              </Badge>
            ) : null}
          </h2>
          <p className="flex flex-wrap gap-x-3 text-xs text-fg-3 tabular-nums empty:hidden">
            {type !== entry.title ? <span>{type}</span> : null}
            {entry.prefix ? (
              <span className="wrap-anywhere">
                {t('providersPage.detail.fields.prefix')} {entry.prefix}
              </span>
            ) : null}
            {entry.priority !== 0 ? (
              <span>
                {t('providersPage.toolbar.sort.priority')} {entry.priority}
              </span>
            ) : null}
          </p>
        </div>
      </div>

      {/* Below the name, not below the logo. */}
      <div className="min-w-0 text-xs wrap-anywhere text-fg-3 @max-4xl:order-1 @max-4xl:col-span-2 @max-4xl:pl-9">
        {entry.endpoint || entry.brand === 'claude' ? (
          <span className="font-mono">{entry.endpoint ?? CLAUDE_DEFAULT_ENDPOINT}</span>
        ) : (
          t('providersPage.row.defaultEndpoint')
        )}
      </div>
      <div className="flex gap-x-4 tabular-nums @max-4xl:order-1 @max-4xl:col-span-2 @max-4xl:pl-9 @4xl:contents">
        <span>
          {activeKeyCount > 0 && activeKeyCount < keyCount
            ? t('providersPage.connections.keysActive', { active: activeKeyCount, count: keyCount })
            : t('providersPage.connections.keyCount', { count: keyCount })}
        </span>
        <span>
          {entry.modelCount > 0
            ? t('providersPage.row.modelCount', { count: entry.modelCount })
            : null}
        </span>
      </div>

      <div className="flex items-center justify-end gap-2">
        <ToggleSwitch
          checked={enabled}
          disabled={disableMutations || keyCount === 0}
          onChange={onToggle}
          ariaLabel={t('row_list.enable', { name: entry.title })}
        />
        <ActionMenu
          label={t('row_list.actions', { name: entry.title })}
          items={[
            {
              label: t('providersPage.actions.edit'),
              onSelect: onEdit,
              disabled: disableMutations,
            },
            { label: t('providersPage.detail.title'), onSelect: onDetails },
            {
              label: t('providersPage.actions.delete'),
              onSelect: onDelete,
              disabled: disableMutations,
              danger: true,
              separated: true,
            },
          ]}
        />
      </div>
    </div>
  );
}
