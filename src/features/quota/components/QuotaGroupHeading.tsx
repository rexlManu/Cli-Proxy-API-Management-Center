/** Provider name above its accounts, with what they have left together. */

import { useTranslation } from 'react-i18next';
import { getAuthFileIcon, getTypeLabel } from '@/features/authFiles/constants';
import type { ResolvedTheme } from '@/types';
import { weeklyTotal } from '../ledger';
import type { QuotaFileEntry } from '../logic';
import type { QuotaCardState } from '../providers';
import type { QuotaProviderType } from '../providers/types';
import styles from './QuotaGroupHeading.module.scss';

type QuotaGroupHeadingProps = {
  provider: QuotaProviderType;
  entries: QuotaFileEntry[];
  quotaFor: (entry: QuotaFileEntry) => QuotaCardState | undefined;
  resolvedTheme: ResolvedTheme;
};

export function QuotaGroupHeading({
  provider,
  entries,
  quotaFor,
  resolvedTheme,
}: QuotaGroupHeadingProps) {
  const { t } = useTranslation();
  const total = weeklyTotal(provider, entries, quotaFor);
  const icon = getAuthFileIcon(provider, resolvedTheme);

  return (
    <div className={styles.heading}>
      {icon && <img src={icon} alt="" width={18} height={18} />}
      <h2>{getTypeLabel(t, provider)}</h2>
      {total && (
        <p>
          {t('quota_management.weekly_limit')} <strong>{Math.round(total.remaining)}%</strong>{' '}
          {t('quota_management.summary_total', { total: total.capacity })}
        </p>
      )}
    </div>
  );
}
