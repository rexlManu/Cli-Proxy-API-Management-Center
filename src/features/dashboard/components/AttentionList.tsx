/** Accounts that need the user: an expired login, an error, or a quota block. */

import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  getAuthFileIcon,
  getAuthFileStatusMessage,
  isProblemAuthFile,
} from '@/features/authFiles/constants';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { fileNeedsRecoverySignIn, recoverySignInLabel } from '@/features/authFiles/recoveryValue';
import type { ResolvedTheme } from '@/types';
import type { AuthFileItem } from '@/types/authFile';
import styles from './AttentionList.module.scss';

type AttentionListProps = {
  files: readonly AuthFileItem[];
  resolvedTheme: ResolvedTheme;
};

export function AttentionList({ files, resolvedTheme }: AttentionListProps) {
  const { t } = useTranslation();
  // The proxy may disable an account when its login dies, so disabled ones count here too.
  const problems = files.filter((file) => isProblemAuthFile(file) || fileNeedsRecoverySignIn(file));
  if (problems.length === 0) return null;

  return (
    <section className={styles.panel} aria-labelledby="dashboard-attention">
      <h2 id="dashboard-attention" className={styles.title}>
        {t('dashboard.attention_title', { count: problems.length })}
      </h2>
      <ul className={styles.list}>
        {problems.map((file) => {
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
                <span className={styles.name}>{deriveAuthFileIdentity(file).primary}</span>
                <span className={styles.reason}>{reason}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
