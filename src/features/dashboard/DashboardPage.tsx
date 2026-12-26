import { useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ayane/button';
import { EmptyState } from '@/components/ayane/empty-state';
import { Skeleton } from '@/components/ayane/skeleton';
import { LoadError } from '@/components/ui/LoadError';
import { PageHeader } from '@/components/ui/PageHeader';
import { isProblemAuthFile } from '@/features/authFiles/constants';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { fileNeedsRecoverySignIn } from '@/features/authFiles/recoveryValue';
import { maskQuotaEmail } from '@/features/quota/ledger';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAuthStore } from '@/stores';
import type { AuthFileItem } from '@/types/authFile';
import { useDashboardOverview } from './hooks/useDashboardOverview';
import { AttentionList } from './components/AttentionList';
import { QuotaGlance } from './components/QuotaGlance';
import { TrafficPanel } from './components/TrafficPanel';

export function DashboardPage() {
  const { t } = useTranslation();
  const apiBase = useAuthStore((state) => state.apiBase);
  // The choice made on the quota page.
  const [showEmails] = useLocalStorage('quotaPage.showEmails', true);
  const shownName = useCallback(
    (name: string) => (showEmails ? name : maskQuotaEmail(name)),
    [showEmails]
  );
  const accountName = useCallback(
    (file: AuthFileItem) => shownName(deriveAuthFileIdentity(file).primary),
    [shownName]
  );

  const {
    connectionStatus,
    connected,
    nothingConnected,
    traffic,
    providers,
    authFiles,
    loadError,
    refresh,
  } = useDashboardOverview();

  useHeaderRefresh(refresh, connected);

  // The proxy may disable an account when its login dies, so disabled ones count here too.
  const problems = useMemo(
    () => authFiles?.filter((file) => isProblemAuthFile(file) || fileNeedsRecoverySignIn(file)),
    [authFiles]
  );
  const allClear = connected && Boolean(authFiles?.length) && problems?.length === 0;

  const connectionLabel = t(
    connectionStatus === 'connected'
      ? 'common.connected'
      : connectionStatus === 'connecting'
        ? 'common.connecting'
        : 'common.disconnected'
  );

  return (
    <div className="flex flex-col gap-panels">
      <PageHeader
        title={t('nav.dashboard')}
        meta={
          <p
            className={
              connectionStatus === 'disconnected' || connectionStatus === 'error'
                ? 'text-negative'
                : undefined
            }
          >
            {allClear ? `${connectionLabel} · ${t('dashboard.all_clear')}` : connectionLabel}
          </p>
        }
      />

      {loadError && (
        <LoadError
          message={t('dashboard.load_failed', { message: loadError })}
          onRetry={() => void refresh()}
        />
      )}

      {nothingConnected ? (
        <EmptyState
          title={t('dashboard.empty_title')}
          description={t('dashboard.empty_desc')}
          action={
            <Button variant="primary" nativeButton={false} render={<Link to="/oauth" />}>
              {t('dashboard.empty_action')}
            </Button>
          }
        />
      ) : authFiles ? (
        <>
          {problems && problems.length > 0 && (
            <AttentionList problems={problems} accountName={accountName} />
          )}
          <QuotaGlance
            key={apiBase}
            files={authFiles}
            accountName={accountName}
            seatName={shownName}
          />
          <TrafficPanel traffic={traffic} providers={providers} />
        </>
      ) : (
        !loadError &&
        connected && (
          <div className="flex flex-col gap-panels" role="status">
            <span className="sr-only">{t('common.loading')}</span>
            <Skeleton className="h-48 rounded-md" />
            <Skeleton className="h-72 rounded-md" />
          </div>
        )
      )}
    </div>
  );
}
