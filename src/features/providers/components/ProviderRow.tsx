import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import rows from '@/components/providers/RowList.module.scss';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import type { ProviderEntry } from '../resourceView';
import { BrandLogo } from './BrandLogo';
import styles from './ProviderRow.module.scss';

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
    <li
      data-row={entry.id}
      className={[rows.row, styles.row, enabled ? '' : rows.off].filter(Boolean).join(' ')}
      aria-labelledby={titleId}
    >
      <div className={`${rows.identity} ${styles.identity}`}>
        <BrandLogo brand={entry.brand} />
        <div className={rows.identityText}>
          <h2 className={rows.name}>
            <button id={titleId} type="button" disabled={disableMutations} onClick={onEdit}>
              {entry.title}
            </button>
          </h2>
          <p className={rows.sub}>
            {type !== entry.title && <span>{type}</span>}
            {entry.prefix && (
              <span>
                {t('providersPage.detail.fields.prefix')} {entry.prefix}
              </span>
            )}
            {entry.priority !== 0 && (
              <span>
                {t('providersPage.toolbar.sort.priority')} {entry.priority}
              </span>
            )}
            {failing && (
              <span className={rows.failed}>
                {t('providersPage.row.failing', {
                  failed: recent.totalFailure,
                  total: recent.totalFailure + recent.totalSuccess,
                })}
              </span>
            )}
          </p>
        </div>
      </div>
      <div className={`${rows.fact} ${styles.endpoint}`}>
        {entry.endpoint || entry.brand === 'claude' ? (
          <span className={rows.mono}>{entry.endpoint ?? CLAUDE_DEFAULT_ENDPOINT}</span>
        ) : (
          t('providersPage.row.defaultEndpoint')
        )}
      </div>
      <div className={`${rows.fact} ${styles.counts}`}>
        <span>
          {activeKeyCount > 0 && activeKeyCount < keyCount
            ? t('providersPage.connections.keysActive', { active: activeKeyCount, count: keyCount })
            : t('providersPage.connections.keyCount', { count: keyCount })}
        </span>
        {entry.modelCount > 0 && (
          <span>{t('providersPage.row.modelCount', { count: entry.modelCount })}</span>
        )}
      </div>
      <div className={`${rows.actions} ${styles.actions}`}>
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
            },
          ]}
        />
      </div>
    </li>
  );
}
