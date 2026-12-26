import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { cn } from 'cn';
import { Alert, AlertTitle } from '@/components/ayane/alert';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ayane/card';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ayane/collapsible';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ayane/input-group';
import { Skeleton } from '@/components/ayane/skeleton';
import { Stat, StatGroup, StatLabel, StatValue } from '@/components/ayane/stat';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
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
  { href: 'https://github.com/rexlManu/CLIProxyAPI', label: 'system_info.link_main_repo' },
  {
    href: 'https://github.com/rexlManu/Cli-Proxy-API-Management-Center',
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

/** A value that copies itself. `quiet` hides the icon until hover or focus with a mouse. */
function CopyValue({
  value,
  label,
  description,
  quiet = false,
  className,
}: {
  value: string;
  label?: string;
  description?: string;
  quiet?: boolean;
  className?: string;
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
      className={cn(
        'group ay-wash inline-flex max-w-full min-w-0 items-center gap-2 rounded-xs text-left text-fg-1 pointer-coarse:min-h-10',
        className
      )}
      title={description}
      aria-label={t('system_info.copy_value', { value })}
      aria-description={label}
      onClick={() => void copy()}
    >
      <span className="min-w-0 font-mono text-sm wrap-anywhere">{value}</span>
      {label && <small className="min-w-0 text-xs wrap-anywhere text-fg-3">{label}</small>}
      <span
        className={cn(
          'relative size-3.5 shrink-0 text-fg-3',
          quiet &&
            !copied &&
            'pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-visible:opacity-100'
        )}
        aria-hidden="true"
      >
        <span className={cn('absolute inset-0', copied && 'opacity-0')}>
          <IconCopy size={14} />
        </span>
        <span className={cn('absolute inset-0 text-positive', !copied && 'opacity-0')}>
          <IconCheck size={14} />
        </span>
      </span>
      <span className="sr-only" role="status">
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
    () => typeof window !== 'undefined' && window.matchMedia('(width < 768px)').matches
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
    <div className="flex flex-col gap-panels">
      <PageHeader
        title={t('system_info.title')}
        meta={
          <p
            className={
              connectionStatus === 'disconnected' || connectionStatus === 'error'
                ? 'text-negative'
                : undefined
            }
            role="status"
          >
            {connectionLabel}
          </p>
        }
        actions={
          <Button onClick={() => void handleVersionCheck()} loading={checkingVersion}>
            {t('system_info.version_check_button')}
          </Button>
        }
      />

      {versionResult && (
        <Alert
          role="status"
          variant={
            versionResult.tone === 'update'
              ? 'brand'
              : versionResult.tone === 'error'
                ? 'negative'
                : 'default'
          }
        >
          <AlertTitle className="min-w-0 wrap-anywhere">{versionResult.message}</AlertTitle>
        </Alert>
      )}

      <div className="grid items-start gap-panels lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card lit className="min-w-0 pb-0" aria-label={t('system_info.title')}>
          <CardContent>
            <StatGroup>
              <Stat size="sm">
                <StatLabel>{t('footer.api_version')}</StatLabel>
                <StatValue className="wrap-anywhere">{apiVersion}</StatValue>
              </Stat>
              <Stat size="sm">
                <StatLabel>{t('footer.version')}</StatLabel>
                <StatValue>
                  {/* Seven quick clicks open the request log setting. */}
                  <button
                    type="button"
                    className="min-w-0 rounded-xs text-left wrap-anywhere pointer-coarse:min-h-10"
                    aria-label={`${t('footer.version')} ${appVersion}`}
                    onClick={handleInfoVersionTap}
                  >
                    {appVersion}
                  </button>
                </StatValue>
              </Stat>
              {buildTime && (
                <Stat size="sm">
                  <StatLabel>{t('footer.build_date')}</StatLabel>
                  <StatValue>{buildTime}</StatValue>
                </Stat>
              )}
            </StatGroup>
          </CardContent>
          {(apiBase || config?.serverId) && (
            <CardContent className="border-t border-line px-0">
              <dl className="divide-y divide-line">
                {apiBase && (
                  <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 px-4 py-1.5">
                    <dt className="text-xs text-fg-3">{t('common.base_url')}</dt>
                    <dd className="min-w-0">
                      <CopyValue key={apiBase} value={apiBase} />
                    </dd>
                  </div>
                )}
                {config?.serverId && (
                  <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 px-4 py-1.5">
                    <dt className="text-xs text-fg-3">
                      {t('config_management.visual.serverExtras.serverId.label')}
                    </dt>
                    <dd className="min-w-0">
                      <CopyValue key={config.serverId} value={config.serverId} />
                    </dd>
                  </div>
                )}
              </dl>
            </CardContent>
          )}
        </Card>

        <Card className="min-w-0 gap-0">
          <CardHeader className="pb-3">
            <CardTitle>{t('system_info.quick_links_title')}</CardTitle>
          </CardHeader>
          <CardContent className="border-t border-line px-0">
            <nav
              className="flex flex-col divide-y divide-line"
              aria-label={t('system_info.quick_links_title')}
            >
              {LINKS.map(({ href, label }) => (
                <a
                  href={href}
                  key={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ay-wash flex min-h-11 items-center px-4 font-medium text-brand-hi"
                >
                  {t(label)}
                </a>
              ))}
            </nav>
          </CardContent>
          <CardFooter>
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2"
              onClick={handleClearLoginStorage}
            >
              {t('system_info.clear_login_button')}
            </Button>
          </CardFooter>
        </Card>
      </div>

      <Card className="gap-0 pb-0" aria-labelledby="system-models">
        <CardHeader className="flex flex-wrap items-center gap-x-3 gap-y-2 pb-3">
          <CardTitle id="system-models" className="flex items-baseline gap-2 max-md:w-full">
            {t('system_info.models_title')}
            {models.length > 0 && (
              <span className="text-sm font-normal text-fg-3 tabular-nums" role="status">
                <span aria-hidden="true">{filteredModels.length}</span>
                <span className="sr-only">
                  {t('system_info.models_count', { count: filteredModels.length })}
                </span>
              </span>
            )}
          </CardTitle>
          <InputGroup className="md:ml-auto md:max-w-80">
            <InputGroupAddon>
              <IconSearch size={16} aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('system_info.models_search')}
              aria-label={t('system_info.models_search')}
            />
          </InputGroup>
          <Tooltip content={t('system_info.models_catalog_refresh_hint')}>
            <Button
              variant="secondary"
              onClick={() => void handleCatalogRefresh()}
              loading={syncingModelCatalog}
              disabled={modelsLoading || connectionStatus !== 'connected'}
            >
              {t('system_info.models_catalog_refresh_button')}
            </Button>
          </Tooltip>
          <Link
            to="/config?field=modelCatalog"
            className="inline-flex items-center text-sm text-brand-hi pointer-coarse:min-h-10"
          >
            {t('system_info.models_catalog_sources_link')}
          </Link>
        </CardHeader>

        <CardContent className="divide-y divide-line border-t border-line px-0">
          {modelsLoading && models.length === 0 ? (
            <div className="flex flex-col gap-3 p-4" role="status">
              <span className="sr-only">{t('system_info.models_loading')}</span>
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3.5 w-5/6" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          ) : modelStatus ? (
            <div
              className={cn(
                'flex flex-wrap items-center gap-x-4 gap-y-2 p-4 wrap-anywhere',
                modelStatus.type === 'error' ? 'text-negative' : 'text-warn'
              )}
              role="status"
            >
              {modelStatus.message}
              {modelStatus.type === 'error' && (
                <Button variant="secondary" size="sm" onClick={() => void fetchModels(true)}>
                  {t('common.try_again')}
                </Button>
              )}
            </div>
          ) : (
            groupedModels.length === 0 && (
              <p className="p-4 text-fg-3" role="status">
                {t(
                  models.length > 0 ? 'system_info.models_no_matches' : 'system_info.models_empty'
                )}
              </p>
            )
          )}
          {groupedModels.map((group) => {
            const icon = getIconForCategory(group.id);
            const heading = (
              <>
                {icon && <img src={icon} alt="" className="size-4.5 object-contain" />}
                {group.label}
                <span className="font-normal text-fg-3 tabular-nums">{group.items.length}</span>
              </>
            );
            const list = (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-x-4">
                {group.items.map((model) => (
                  <li key={model.name} className="min-w-0">
                    <CopyValue
                      value={model.name}
                      label={model.alias || model.displayName}
                      description={model.description}
                      quiet
                      className="min-h-7.5 w-full"
                    />
                  </li>
                ))}
              </ul>
            );
            const rowClass =
              'grid gap-x-4 gap-y-1 px-4 md:grid-cols-[132px_minmax(0,1fr)] md:py-2.5';
            const headingClass = 'flex items-center gap-2 text-sm font-semibold text-fg-1';

            return collapsible ? (
              <Collapsible
                key={group.id}
                className={rowClass}
                open={query.trim() !== '' || openFamilies.includes(group.id)}
                onOpenChange={(open) =>
                  setOpenFamilies((current) =>
                    open ? [...current, group.id] : current.filter((id) => id !== group.id)
                  )
                }
              >
                <h3>
                  <CollapsibleTrigger className={cn(headingClass, 'group min-h-11 w-full')}>
                    {heading}
                    <IconChevronDown
                      size={16}
                      className="ml-auto text-fg-3 group-data-panel-open:rotate-180"
                    />
                  </CollapsibleTrigger>
                </h3>
                <CollapsibleContent>
                  <div className="pb-2">{list}</div>
                </CollapsibleContent>
              </Collapsible>
            ) : (
              <div key={group.id} className={rowClass}>
                <h3 className={cn(headingClass, 'min-h-7.5 self-start')}>{heading}</h3>
                {list}
              </div>
            );
          })}
        </CardContent>
      </Card>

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
        <div className="flex flex-col gap-4">
          <Alert variant="warn">
            <AlertTitle>{t('basic_settings.request_log_warning')}</AlertTitle>
          </Alert>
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
