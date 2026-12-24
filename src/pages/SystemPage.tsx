import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { Skeleton } from '@/components/ui/Skeleton';
import { Tooltip } from '@/components/ui/Tooltip';
import { IconCheck, IconChevronDown, IconCopy, IconSearch } from '@/components/ui/icons';
import {
  useAuthStore,
  useConfigStore,
  useNotificationStore,
  useModelsStore,
  useThemeStore,
} from '@/stores';
import { apiClient, configApi, modelsApi, versionApi } from '@/services/api';
import { useApiKeyForModels } from '@/hooks/useApiKeysForModels';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { formatDateTimeValue } from '@/utils/format';
import { compareVersions } from '@/utils/compareVersions';
import { classifyModels } from '@/utils/models';
import { STORAGE_KEY_AUTH } from '@/utils/constants';
import { copyToClipboard } from '@/utils/clipboard';
import iconGemini from '@/assets/icons/gemini.svg';
import iconClaude from '@/assets/icons/claude.svg';
import iconMeta from '@/assets/icons/meta.svg';
import iconCopilot from '@/assets/icons/copilot.svg';
import iconDevinLight from '@/assets/icons/devin.svg';
import iconDevinDark from '@/assets/icons/devin-dark.svg';
import iconOpenaiLight from '@/assets/icons/openai-light.svg';
import iconOpenaiDark from '@/assets/icons/openai-dark.svg';
import iconQwen from '@/assets/icons/qwen.svg';
import iconKimiLight from '@/assets/icons/kimi-light.svg';
import iconKimiDark from '@/assets/icons/kimi-dark.svg';
import iconGlm from '@/assets/icons/glm.svg';
import iconGrok from '@/assets/icons/grok.svg';
import iconGrokDark from '@/assets/icons/grok-dark.svg';
import iconDeepseek from '@/assets/icons/deepseek.svg';
import iconMinimax from '@/assets/icons/minimax.svg';
import iconXiaomi from '@/assets/icons/xiaomi.svg';
import iconStepfun from '@/assets/icons/stepfun.svg';
import iconStepfunDark from '@/assets/icons/stepfun-dark.svg';
import styles from './SystemPage.module.scss';

const MODEL_CATEGORY_ICONS: Record<string, string | { light: string; dark: string }> = {
  devin: { light: iconDevinLight, dark: iconDevinDark },
  gpt: { light: iconOpenaiLight, dark: iconOpenaiDark },
  claude: iconClaude,
  meta: iconMeta,
  copilot: iconCopilot,
  gemini: iconGemini,
  qwen: iconQwen,
  kimi: { light: iconKimiDark, dark: iconKimiLight },
  glm: iconGlm,
  grok: { light: iconGrok, dark: iconGrokDark },
  deepseek: iconDeepseek,
  minimax: iconMinimax,
  xiaomi: iconXiaomi,
  stepfun: { light: iconStepfun, dark: iconStepfunDark },
};

const LINKS = [
  { href: 'https://github.com/kevin0xf/CLIProxyAPI', label: 'system_info.link_main_repo' },
  {
    href: 'https://github.com/kevin0xf/Cli-Proxy-API-Management-Center',
    label: 'system_info.link_webui_repo',
  },
  { href: 'https://help.router-for.me/', label: 'system_info.link_docs' },
] as const;

/**
 * A build from source is named by `git describe`, such as v8.1.37-2-gae24fb1: two commits
 * after v8.1.37. Compare it as that release, or it would look older than the release itself.
 */
const releaseOf = (version: string | null) =>
  version?.replace(/(?:-\d+-g[\da-f]{7,})?(?:-dirty)?$/i, '');

function CopyValue({
  value,
  label,
  description,
}: {
  value: string;
  label?: string;
  description?: string;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    if (!(await copyToClipboard(value))) {
      useNotificationStore.getState().showNotification(t('notification.copy_failed'), 'error');
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1400);
  };

  return (
    <button
      type="button"
      className={styles.copy}
      title={description}
      aria-label={t('system_info.copy_value', { value })}
      aria-description={label}
      onClick={() => void copy()}
    >
      <span>{value}</span>
      {label && <small>{label}</small>}
      <span className={styles.copyGlyph} data-copied={copied} aria-hidden="true">
        <IconCopy size={13} />
        <IconCheck size={13} />
      </span>
      <span className="visually-hidden" role="status">
        {copied ? t('auth_login.copied') : ''}
      </span>
    </button>
  );
}

export function SystemPage() {
  const { t, i18n } = useTranslation();
  const showNotification = useNotificationStore((state) => state.showNotification);
  const showConfirmation = useNotificationStore((state) => state.showConfirmation);
  const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
  const connectionStatus = useAuthStore((state) => state.connectionStatus);
  const apiBase = useAuthStore((state) => state.apiBase);
  const managementKey = useAuthStore((state) => state.managementKey);
  const serverVersion = useAuthStore((state) => state.serverVersion);
  const serverBuildDate = useAuthStore((state) => state.serverBuildDate);
  const logout = useAuthStore((state) => state.logout);
  const config = useConfigStore((state) => state.config);
  const fetchConfig = useConfigStore((state) => state.fetchConfig);
  const updateConfigValue = useConfigStore((state) => state.updateConfigValue);

  const models = useModelsStore((state) => state.models);
  const modelsStoreLoading = useModelsStore((state) => state.loading);
  const fetchModelsFromStore = useModelsStore((state) => state.fetchModels);

  const [modelStatus, setModelStatus] = useState<{
    type: 'warning' | 'error';
    message: string;
  }>();
  const [modelsRequestLoading, setModelsRequestLoading] = useState(false);
  const [syncingModelCatalog, setSyncingModelCatalog] = useState(false);
  const modelsLoading = modelsStoreLoading || modelsRequestLoading;
  const [requestLogModalOpen, setRequestLogModalOpen] = useState(false);
  const [requestLogDraft, setRequestLogDraft] = useState(false);
  const [requestLogTouched, setRequestLogTouched] = useState(false);
  const [requestLogSaving, setRequestLogSaving] = useState(false);
  const [checkingVersion, setCheckingVersion] = useState(false);
  const [versionResult, setVersionResult] = useState<{
    tone?: 'update' | 'error';
    message: string;
  }>();

  const versionTapCount = useRef(0);
  const modelsRequestId = useRef(0);
  const catalogRequestId = useRef(0);
  const versionTapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [query, setQuery] = useState('');
  // On a phone the whole list is several screens long, so each family opens on its own.
  const [collapsible] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches
  );
  const [openFamilies, setOpenFamilies] = useState<readonly string[]>([]);
  const filteredModels = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return models;
    return models.filter(({ name, alias, displayName }) =>
      [name, alias, displayName].some((value) => value?.toLowerCase().includes(term))
    );
  }, [models, query]);
  const otherLabel = t('system_info.other_models');
  const groupedModels = useMemo(
    () => classifyModels(filteredModels, { otherLabel }),
    [filteredModels, otherLabel]
  );
  const requestLogEnabled = config?.requestLog ?? false;
  const requestLogDirty = requestLogDraft !== requestLogEnabled;
  const canEditRequestLog = connectionStatus === 'connected' && Boolean(config);

  const appVersion = __APP_VERSION__ || t('system_info.version_unknown');
  const apiVersion = serverVersion || t('system_info.version_unknown');
  const buildTime = formatDateTimeValue(serverBuildDate, i18n.language);

  const connectionLabel =
    connectionStatus === 'error' ? t('common.error') : t(`common.${connectionStatus}_status`);

  const getIconForCategory = (categoryId: string): string | null => {
    const iconEntry = MODEL_CATEGORY_ICONS[categoryId];
    if (!iconEntry) return null;
    if (typeof iconEntry === 'string') return iconEntry;
    return resolvedTheme === 'dark' ? iconEntry.dark : iconEntry.light;
  };

  const resolveApiKey = useApiKeyForModels();

  const fetchModels = async (forceRefresh = false) => {
    const requestId = ++modelsRequestId.current;
    const revision = apiClient.getConnectionRevision();
    const isCurrent = () =>
      requestId === modelsRequestId.current && revision === apiClient.getConnectionRevision();
    if (connectionStatus !== 'connected') {
      setModelStatus({
        type: 'warning',
        message: t('notification.connection_required'),
      });
      return;
    }

    if (!apiBase) {
      showNotification(t('notification.connection_required'), 'warning');
      return;
    }

    setModelStatus(undefined);
    setModelsRequestLoading(true);
    try {
      await fetchModelsFromStore(apiBase, resolveApiKey, forceRefresh);
    } catch (err: unknown) {
      if (!isCurrent()) return;
      const message = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
      const suffix = message ? `: ${message}` : '';
      const text = `${t('system_info.models_error')}${suffix}`;
      setModelStatus({ type: 'error', message: text });
    } finally {
      if (isCurrent()) setModelsRequestLoading(false);
    }
  };

  useHeaderRefresh(() => fetchModels(true), connectionStatus === 'connected');

  const handleCatalogRefresh = async () => {
    if (syncingModelCatalog || modelsLoading || connectionStatus !== 'connected') return;
    const requestId = ++catalogRequestId.current;
    const revision = apiClient.getConnectionRevision();
    const isCurrent = () =>
      requestId === catalogRequestId.current && revision === apiClient.getConnectionRevision();
    setSyncingModelCatalog(true);
    try {
      await modelsApi.refreshCatalog(isCurrent);
      if (!isCurrent()) return;
      await fetchModels(true);
      if (!isCurrent()) return;
      showNotification(t('system_info.models_catalog_refresh_success'), 'success');
    } catch (error: unknown) {
      if (!isCurrent()) return;
      const message = error instanceof Error ? error.message : '';
      showNotification(
        `${t('system_info.models_catalog_refresh_failed')}${message ? `: ${message}` : ''}`,
        'error'
      );
    } finally {
      if (isCurrent()) setSyncingModelCatalog(false);
    }
  };

  const handleClearLoginStorage = () => {
    showConfirmation({
      title: t('system_info.clear_login_button'),
      message: t('system_info.clear_login_confirm'),
      variant: 'danger',
      confirmText: t('system_info.clear_login_button'),
      onConfirm: () => {
        logout();
        if (typeof localStorage === 'undefined') return;
        const keysToRemove = [STORAGE_KEY_AUTH, 'isLoggedIn', 'apiBase', 'apiUrl', 'managementKey'];
        keysToRemove.forEach((key) => localStorage.removeItem(key));
        showNotification(t('notification.login_storage_cleared'), 'success');
      },
    });
  };

  const openRequestLogModal = useCallback(() => {
    setRequestLogTouched(false);
    setRequestLogDraft(requestLogEnabled);
    setRequestLogModalOpen(true);
  }, [requestLogEnabled]);

  const handleInfoVersionTap = useCallback(() => {
    versionTapCount.current += 1;
    if (versionTapTimer.current) {
      clearTimeout(versionTapTimer.current);
    }

    if (versionTapCount.current >= 7) {
      versionTapCount.current = 0;
      versionTapTimer.current = null;
      openRequestLogModal();
      return;
    }

    versionTapTimer.current = setTimeout(() => {
      versionTapCount.current = 0;
      versionTapTimer.current = null;
    }, 1500);
  }, [openRequestLogModal]);

  const handleRequestLogClose = useCallback(() => {
    setRequestLogModalOpen(false);
    setRequestLogTouched(false);
  }, []);

  const handleRequestLogSave = async () => {
    if (!canEditRequestLog) return;
    if (!requestLogDirty) {
      setRequestLogModalOpen(false);
      return;
    }

    const revision = apiClient.getConnectionRevision();
    setRequestLogSaving(true);

    try {
      await configApi.updateRequestLog(requestLogDraft);
      if (revision !== apiClient.getConnectionRevision()) return;
      updateConfigValue('request-log', requestLogDraft);
      showNotification(t('notification.request_log_updated'), 'success');
      setRequestLogModalOpen(false);
    } catch (error: unknown) {
      if (revision !== apiClient.getConnectionRevision()) return;
      const message =
        error instanceof Error ? error.message : typeof error === 'string' ? error : '';
      showNotification(
        `${t('notification.update_failed')}${message ? `: ${message}` : ''}`,
        'error'
      );
    } finally {
      setRequestLogSaving(false);
    }
  };

  const handleVersionCheck = async () => {
    setCheckingVersion(true);
    setVersionResult(undefined);
    try {
      const data = await versionApi.checkLatest();
      const latest = String(data?.['latest-version'] ?? '');
      if (!latest) {
        setVersionResult({ tone: 'error', message: t('system_info.version_check_error') });
        return;
      }
      const comparison = compareVersions(latest, releaseOf(serverVersion));
      if (comparison === null) {
        setVersionResult({
          message: t('system_info.version_current_missing', { version: latest }),
        });
      } else if (comparison > 0) {
        setVersionResult({
          tone: 'update',
          message: t('system_info.version_update_available', { version: latest }),
        });
      } else {
        setVersionResult({ message: t('system_info.version_is_latest') });
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : typeof error === 'string' ? error : '';
      setVersionResult({
        tone: 'error',
        message: `${t('system_info.version_check_error')}${message ? `: ${message}` : ''}`,
      });
    } finally {
      setCheckingVersion(false);
    }
  };

  useEffect(() => {
    fetchConfig().catch(() => {
      // ignore
    });
  }, [fetchConfig]);

  useEffect(() => {
    if (requestLogModalOpen && !requestLogTouched) {
      setRequestLogDraft(requestLogEnabled);
    }
  }, [requestLogModalOpen, requestLogTouched, requestLogEnabled]);

  useEffect(() => {
    return () => {
      if (versionTapTimer.current) {
        clearTimeout(versionTapTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    setModelsRequestLoading(false);
    setSyncingModelCatalog(false);
    fetchModels();
    return () => {
      modelsRequestId.current += 1;
      catalogRequestId.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionStatus, apiBase, managementKey]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>{t('system_info.title')}</h1>
          <p className={styles.meta} data-status={connectionStatus} role="status">
            {connectionLabel}
          </p>
        </div>
        <Button onClick={() => void handleVersionCheck()} loading={checkingVersion}>
          {t('system_info.version_check_button')}
        </Button>
      </header>

      <section className={styles.panel} aria-label={t('system_info.title')}>
        <p className={styles.result} role="status" data-tone={versionResult?.tone}>
          {versionResult?.message}
        </p>
        <dl className={styles.facts}>
          <div>
            <dt>{t('footer.api_version')}</dt>
            <dd>{apiVersion}</dd>
          </div>
          {buildTime && (
            <div>
              <dt>{t('footer.build_date')}</dt>
              <dd>{buildTime}</dd>
            </div>
          )}
          <div>
            <dt>{t('footer.version')}</dt>
            <dd>
              {/* Seven quick clicks open the request log setting. */}
              <button
                type="button"
                aria-label={`${t('footer.version')} ${appVersion}`}
                onClick={handleInfoVersionTap}
              >
                {appVersion}
              </button>
            </dd>
          </div>
          {apiBase && (
            <div>
              <dt>{t('common.base_url')}</dt>
              <dd>
                <CopyValue key={apiBase} value={apiBase} />
              </dd>
            </div>
          )}
          {config?.serverId && (
            <div>
              <dt>{t('config_management.visual.serverExtras.serverId.label')}</dt>
              <dd>
                <CopyValue key={config.serverId} value={config.serverId} />
              </dd>
            </div>
          )}
        </dl>
      </section>

      <div className={styles.links}>
        <nav aria-label={t('system_info.quick_links_title')}>
          {LINKS.map(({ href, label }) => (
            <a href={href} key={href} target="_blank" rel="noopener noreferrer">
              {t(label)}
            </a>
          ))}
        </nav>
        <Button variant="ghost" size="sm" onClick={handleClearLoginStorage}>
          {t('system_info.clear_login_button')}
        </Button>
      </div>

      <section className={styles.panel} aria-labelledby="system-models">
        <header className={styles.catalogHeader}>
          <h2 id="system-models">
            {t('system_info.models_title')}
            {models.length > 0 && (
              <span className={styles.count} role="status">
                <span aria-hidden="true">{filteredModels.length}</span>
                <span className="visually-hidden">
                  {t('system_info.models_count', { count: filteredModels.length })}
                </span>
              </span>
            )}
          </h2>
          <div className={styles.search}>
            <IconSearch size={16} aria-hidden="true" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('system_info.models_search')}
              aria-label={t('system_info.models_search')}
            />
          </div>
          <Tooltip content={t('system_info.models_catalog_refresh_hint')}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleCatalogRefresh()}
              loading={syncingModelCatalog}
              disabled={modelsLoading || connectionStatus !== 'connected'}
            >
              {t('system_info.models_catalog_refresh_button')}
            </Button>
          </Tooltip>
          <Link to="/config?field=modelCatalog">
            {t('system_info.models_catalog_sources_link')}
          </Link>
        </header>

        {modelsLoading && models.length === 0 ? (
          <div className={styles.loading} role="status">
            <span className="visually-hidden">{t('system_info.models_loading')}</span>
            <Skeleton height={14} width="70%" />
            <Skeleton height={14} width="85%" />
            <Skeleton height={14} width="60%" />
          </div>
        ) : modelStatus ? (
          <p className={styles.notice} role="status" data-tone={modelStatus.type}>
            {modelStatus.message}
            {modelStatus.type === 'error' && (
              <Button variant="secondary" size="sm" onClick={() => void fetchModels(true)}>
                {t('system_info.models_retry')}
              </Button>
            )}
          </p>
        ) : (
          groupedModels.length === 0 && (
            <p className={styles.notice} role="status">
              {t(models.length > 0 ? 'system_info.models_no_matches' : 'system_info.models_empty')}
            </p>
          )
        )}
        {groupedModels.map((group) => {
          const icon = getIconForCategory(group.id);
          const open = !collapsible || query.trim() !== '' || openFamilies.includes(group.id);
          const heading = (
            <>
              {icon && <img src={icon} alt="" width={18} height={18} />}
              {group.label}
              <span className={styles.count}>{group.items.length}</span>
            </>
          );
          return (
            <div key={group.id} className={styles.family}>
              <h3>
                {collapsible ? (
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() =>
                      setOpenFamilies((current) =>
                        current.includes(group.id)
                          ? current.filter((id) => id !== group.id)
                          : [...current, group.id]
                      )
                    }
                  >
                    {heading}
                    <IconChevronDown size={16} />
                  </button>
                ) : (
                  heading
                )}
              </h3>
              {open && (
                <ul>
                  {group.items.map((model) => (
                    <li key={model.name}>
                      <CopyValue
                        value={model.name}
                        label={model.alias || model.displayName}
                        description={model.description}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </section>

      <Modal
        open={requestLogModalOpen}
        onClose={handleRequestLogClose}
        title={t('basic_settings.request_log_title')}
        footer={
          <>
            <Button variant="secondary" onClick={handleRequestLogClose} disabled={requestLogSaving}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={handleRequestLogSave}
              loading={requestLogSaving}
              disabled={!canEditRequestLog || !requestLogDirty}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <div className="request-log-modal">
          <div className="status-badge warning">{t('basic_settings.request_log_warning')}</div>
          <ToggleSwitch
            label={t('basic_settings.request_log_enable')}
            labelPosition="left"
            checked={requestLogDraft}
            disabled={!canEditRequestLog || requestLogSaving}
            onChange={(value) => {
              setRequestLogDraft(value);
              setRequestLogTouched(true);
            }}
          />
        </div>
      </Modal>
    </div>
  );
}
