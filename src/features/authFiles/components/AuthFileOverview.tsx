import { Fragment, useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ayane/alert';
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
import { readUpstreamError } from '@/utils/upstreamError';
import { AuthFileCooldownSection } from './AuthFileCooldownSection';
import { AuthFileQuotaSection } from './AuthFileQuotaSection';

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

  const message = readUpstreamError(getAuthFileStatusMessage(file));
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
  const facts: [label: string, value: ReactNode][] = [];
  if (success + failure > 0) {
    facts.push([
      t('auth_files.card_requests'),
      <>
        {t('auth_files.requests_summary', { success, failure })}
        {activity.totalSuccess + activity.totalFailure > 0 && (
          <ProviderStatusBar statusData={activity} />
        )}
      </>,
    ]);
  }
  if (supportsSiwcBinding(file)) {
    facts.push([
      'SIWC',
      [
        t(`siwc.${getSiwcBindingStatus(file)}`),
        siwcExpires && t('siwc.expires', { date: siwcExpires }),
      ]
        .filter(Boolean)
        .join(' · '),
    ]);
  }
  if (modified !== '-') facts.push([t('auth_files.file_modified'), modified]);

  return (
    <div className="flex flex-col gap-5">
      {problem && (
        <Alert variant="negative" role="status">
          <AlertTitle className="min-w-0 wrap-anywhere">{problem}</AlertTitle>
          {needsSignIn && message ? (
            <AlertDescription className="min-w-0 wrap-anywhere">{message}</AlertDescription>
          ) : null}
          {needsSignIn ? (
            <AlertAction>
              <Button
                variant="secondary"
                size="sm"
                onClick={props.onRecovery}
                disabled={!props.onRecovery}
              >
                {t('recovery.sign_in')}
              </Button>
            </AlertAction>
          ) : null}
        </Alert>
      )}

      <AuthFileCooldownSection
        snapshot={file.cooldownSnapshot}
        resetting={props.cooldownResetting}
        resetDisabled={disableControls || busy}
        onReset={typeof file.authIndex === 'string' ? () => props.onCooldownReset(file) : undefined}
      />

      {quotaType && (
        <section aria-labelledby={quotaTitleId} className="flex flex-col gap-3">
          <h3 className="text-base" id={quotaTitleId}>
            {t('nav.quota_management')}
          </h3>
          <AuthFileQuotaSection
            file={file}
            quotaType={quotaType}
            disableControls={disableControls}
          />
        </section>
      )}

      {facts.length > 0 ? (
        <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-4 gap-y-2 md:grid-cols-[8rem_minmax(0,1fr)]">
          {facts.map(([label, value]) => (
            <Fragment key={label}>
              <dt className="text-fg-3">{label}</dt>
              <dd className="text-fg-1 tabular-nums">{value}</dd>
            </Fragment>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
