import { useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ayane/empty-state';
import { Skeleton } from '@/components/ui/Skeleton';
import { isProblemAuthFile } from '@/features/authFiles/constants';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { fileNeedsRecoverySignIn } from '@/features/authFiles/recoveryValue';
import { maskQuotaEmail } from '@/features/quota/ledger';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAuthStore, useThemeStore } from '@/stores';
import type { AuthFileItem } from '@/types/authFile';
import { useDashboardOverview } from './hooks/useDashboardOverview';
import { AttentionList } from './components/AttentionList';
import { QuotaGlance } from './components/QuotaGlance';
import { TrafficPanel } from './components/TrafficPanel';
import styles from './dashboard.module.scss';

export function DashboardPage() {
  const { t } = useTranslation();
  const apiBase = useAuthStore((state) => state.apiBase);
  const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
  // The choice made on the quota page.
  const [showEmails] = useLocalStorage('quotaPage.showEmails', true);
  const accountName = useCallback(
    (file: AuthFileItem) => {
      const name = deriveAuthFileIdentity(file).primary;
      return showEmails ? name : maskQuotaEmail(name);
    },
    [showEmails]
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
    <div className={styles.page}>
      <header>
        <h1>{t('nav.dashboard')}</h1>
        <p className={styles.meta} data-status={connectionStatus}>
          {allClear ? `${connectionLabel} · ${t('dashboard.all_clear')}` : connectionLabel}
        </p>
      </header>

      {loadError && (
        <section className={styles.panel} role="alert">
          <p>{t('dashboard.load_failed', { message: loadError })}</p>
          <Button variant="secondary" size="sm" onClick={() => void refresh()}>
            {t('common.try_again')}
          </Button>
        </section>
      )}

      {nothingConnected ? (
        <section className={styles.panel}>
          <EmptyState
            title={t('dashboard.empty_title')}
            description={t('dashboard.empty_desc')}
            action={
              <Link to="/oauth" className="btn btn-primary">
                {t('dashboard.empty_action')}
              </Link>
            }
          />
        </section>
      ) : authFiles ? (
        <>
          {problems && problems.length > 0 && (
            <AttentionList
              problems={problems}
              accountName={accountName}
              resolvedTheme={resolvedTheme}
            />
          )}
          <QuotaGlance
            key={apiBase}
            files={authFiles}
            accountName={accountName}
            resolvedTheme={resolvedTheme}
          />
          <TrafficPanel traffic={traffic} providers={providers} />
        </>
      ) : (
        !loadError &&
        connected && (
          <div className={styles.loading} role="status">
            <span className="visually-hidden">{t('common.loading')}</span>
            <Skeleton height={190} />
            <Skeleton height={320} />
          </div>
        )
      )}
    </div>
  );
}
