import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ProviderStatusBar } from '@/components/providers/ProviderStatusBar';
import { Button } from '@/components/ui/Button';
import {
  formatModified,
  getAuthFileStatusMessage,
  hasAuthFileStatusWarning,
  isProblemAuthFile,
} from '@/features/authFiles/constants';
import { resolveAuthFileQuotaType } from '@/features/authFiles/logic';
import { getSiwcBindingStatus, supportsSiwcBinding } from '@/features/oauth/siwcBinding';
import type { AuthFileItem } from '@/types';
import { formatDateTimeValue } from '@/utils/format';
import {
  normalizeRecentRequestBuckets,
  statusBarDataFromRecentRequests,
} from '@/utils/recentRequests';
import { needsRecoverySignIn, recoverySignInLabel } from '../recoveryValue';
import { AuthFileCooldownSection } from './AuthFileCooldownSection';
import { AuthFileQuotaSection } from './AuthFileQuotaSection';
import styles from './AuthFileOverview.module.scss';

export type AuthFileOverviewProps = {
  file: AuthFileItem;
  disableControls: boolean;
  busy: boolean;
  cooldownResetting: boolean;
  onRecovery?: () => void;
  onCooldownReset: (file: AuthFileItem) => void;
};

/** What is known about an account, with the actions that belong to each part. */
export function AuthFileOverview(props: AuthFileOverviewProps) {
  const { t, i18n } = useTranslation();
  const quotaTitleId = useId();
  const { file, disableControls, busy } = props;

  const message = getAuthFileStatusMessage(file);
  const needsSignIn = needsRecoverySignIn(file.recovery);
  const problem = needsSignIn
    ? recoverySignInLabel(t, file.recovery)
    : hasAuthFileStatusWarning(file)
      ? message
      : isProblemAuthFile(file)
        ? t('auth_files.status_unavailable')
        : '';
  const quotaType = resolveAuthFileQuotaType(file, 'all');
  const success = file.successCount ?? 0;
  const failure = file.failureCount ?? 0;
  const activity = statusBarDataFromRecentRequests(
    normalizeRecentRequestBuckets(file.recent_requests ?? file.recentRequests)
  );
  const siwcExpires = file.siwcExpiresAt
    ? formatDateTimeValue(file.siwcExpiresAt, i18n.language)
    : '';
  const modified = formatModified(file);

  return (
    <div className={styles.overview}>
      {problem && (
        <div className={styles.problem} role="status">
          <div>
            <strong>{problem}</strong>
            {needsSignIn && message && <p>{message}</p>}
          </div>
          {needsSignIn && (
            <Button size="sm" onClick={props.onRecovery} disabled={!props.onRecovery}>
              {t('recovery.sign_in')}
            </Button>
          )}
        </div>
      )}

      <AuthFileCooldownSection
        snapshot={file.cooldownSnapshot}
        resetting={props.cooldownResetting}
        resetDisabled={disableControls || busy}
        onReset={typeof file.authIndex === 'string' ? () => props.onCooldownReset(file) : undefined}
      />

      {quotaType && (
        <section aria-labelledby={quotaTitleId}>
          <h3 className={styles.heading} id={quotaTitleId}>
            {t('nav.quota_management')}
          </h3>
          <AuthFileQuotaSection
            file={file}
            quotaType={quotaType}
            disableControls={disableControls}
          />
        </section>
      )}

      <dl className={styles.facts}>
        {success + failure > 0 && (
          <div>
            <dt>{t('auth_files.card_requests')}</dt>
            <dd>
              {t('auth_files.requests_summary', { success, failure })}
              {activity.totalSuccess + activity.totalFailure > 0 && (
                <ProviderStatusBar statusData={activity} styles={styles} />
              )}
            </dd>
          </div>
        )}
        {supportsSiwcBinding(file) && (
          <div>
            <dt>SIWC</dt>
            <dd>
              {t(`siwc.${getSiwcBindingStatus(file)}`)}
              {siwcExpires && ` · ${t('siwc.expires', { date: siwcExpires })}`}
            </dd>
          </div>
        )}
        {modified !== '-' && (
          <div>
            <dt>{t('auth_files.file_modified')}</dt>
            <dd>{modified}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
