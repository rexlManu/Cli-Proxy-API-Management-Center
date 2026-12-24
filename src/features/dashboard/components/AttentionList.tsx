/** Accounts that need the user: an expired login, an error, or a quota block. */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getAuthFileIcon, getAuthFileStatusMessage } from '@/features/authFiles/constants';
import { fileNeedsRecoverySignIn, recoverySignInLabel } from '@/features/authFiles/recoveryValue';
import type { ResolvedTheme } from '@/types';
import type { AuthFileItem } from '@/types/authFile';
import styles from './AttentionList.module.scss';

/** More rows would push the quota off the first screen. */
const VISIBLE_ROWS = 4;

type AttentionListProps = {
  problems: readonly AuthFileItem[];
  accountName: (file: AuthFileItem) => string;
  resolvedTheme: ResolvedTheme;
};

export function AttentionList({ problems, accountName, resolvedTheme }: AttentionListProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  return (
    <section className={styles.panel} aria-labelledby="dashboard-attention">
      <header className={styles.head}>
        <h2 id="dashboard-attention">
          {t('dashboard.attention_title', { count: problems.length })}
        </h2>
        {problems.length > VISIBLE_ROWS && (
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={expanded}
            aria-controls="dashboard-attention-list"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded
              ? t('common.collapse')
              : t('dashboard.attention_more', { count: problems.length - VISIBLE_ROWS })}
          </button>
        )}
      </header>
      <ul id="dashboard-attention-list" className={styles.list}>
        {(expanded ? problems : problems.slice(0, VISIBLE_ROWS)).map((file) => {
          const icon = getAuthFileIcon(String(file.type ?? file.provider ?? ''), resolvedTheme);
          const reason = fileNeedsRecoverySignIn(file)
            ? recoverySignInLabel(t, file.recovery)
            : getAuthFileStatusMessage(file) || t('dashboard.health_unavailable');
          return (
            <li key={file.name}>
              <Link
                to={`/auth-files?search=${encodeURIComponent(file.name)}`}
                className={styles.row}
              >
                {icon && <img src={icon} alt="" width={18} height={18} />}
                <span className={styles.name}>{accountName(file)}</span>
                <span className={styles.reason} title={reason}>
                  {reason}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
