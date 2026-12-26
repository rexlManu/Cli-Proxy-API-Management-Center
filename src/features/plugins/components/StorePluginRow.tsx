import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ayane/badge';
import { Skeleton } from '@/components/ayane/skeleton';
import { Button } from '@/components/ui/Button';
import type { PluginStoreEntry } from '@/types';
import {
  buildRepositoryURL,
  isDefaultPluginStoreSource,
  isOfficialPlugin,
} from '../pluginResources';
import { formatInstallType, formatPluginVersion, getStoreEntryTitle } from '../pluginStoreEntries';
import { getStoreEntryDisplay } from '../pluginStoreMetadata';
import { PluginLogo } from './PluginLogo';

export type StoreRowAction =
  | { kind: 'install' }
  | { kind: 'update' }
  | { kind: 'installed'; onConfigure: () => void; configureDisabled: boolean };

interface StorePluginRowProps {
  entry: PluginStoreEntry;
  logo: string;
  action: StoreRowAction;
  installing: boolean;
  /** Install/Update cannot start (not connected, or another install is running). */
  disabled: boolean;
  onInstall: () => void;
}

const ROW =
  'grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2.5 px-4 py-3 md:grid-cols-[auto_minmax(0,1fr)_auto]';
const LINK = 'text-brand-hi underline-offset-4 hover:underline pointer-coarse:py-2.5';

/** Name, what it does and one action; everything else waits behind "Show more". */
export function StorePluginRow({
  entry,
  logo,
  action,
  installing,
  disabled,
  onInstall,
}: StorePluginRowProps) {
  const { t, i18n } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const display = getStoreEntryDisplay(entry, i18n.language);
  const title = getStoreEntryTitle(entry, i18n.language);

  const repositoryURL = buildRepositoryURL(entry.repository);
  const homepageURL = /^https?:\/\//i.test(display.homepage) ? display.homepage : '';
  const missingAuth = entry.authRequired && !entry.authConfigured;
  const sourceName = isDefaultPluginStoreSource(entry)
    ? t('plugin_store.cli_proxy_api_source')
    : entry.sourceName;
  const listedVersion = (entry.installed && entry.installedVersion) || entry.version;

  const details = [
    sourceName ? t('plugin_store.source_name', { source: sourceName }) : '',
    display.license,
    entry.installType
      ? t('plugin_store.install_type', { type: formatInstallType(entry.installType) })
      : '',
    entry.platforms.length > 0
      ? t('plugin_store.platforms', {
          platforms: entry.platforms
            .map((platform) => `${platform.goos}/${platform.goarch}`)
            .join(', '),
        })
      : '',
    entry.authRequired && !missingAuth ? t('plugin_store.auth_configured') : '',
    display.tags.join(', '),
  ].filter(Boolean);
  const meta = [
    listedVersion ? formatPluginVersion(listedVersion) : '',
    display.author,
    action.kind === 'installed' ? t('plugin_store.badge_installed') : '',
  ].filter(Boolean);
  const hasMore =
    details.length > 0 || Boolean(repositoryURL || homepageURL) || display.description.length > 160;

  return (
    <div role="listitem" className={ROW}>
      <PluginLogo key={logo} src={logo} />

      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <h2 className="min-w-0 text-base font-semibold wrap-anywhere text-fg-1">{title}</h2>
          {!isOfficialPlugin(entry) ? (
            <Badge variant="warn">{t('plugin_store.badge_untrusted')}</Badge>
          ) : null}
          {missingAuth ? <Badge variant="warn">{t('plugin_store.auth_required')}</Badge> : null}
        </div>
        {meta.length > 0 ? (
          <p className="text-xs wrap-anywhere text-fg-3 tabular-nums">{meta.join(' · ')}</p>
        ) : null}
        {display.description ? (
          <p
            className={
              expanded
                ? 'max-w-[80ch] wrap-anywhere text-fg-2'
                : 'line-clamp-2 max-w-[80ch] wrap-anywhere text-fg-2'
            }
          >
            {display.description}
          </p>
        ) : null}
        {expanded ? (
          <div id={detailsId} className="flex max-w-[80ch] flex-col gap-1 text-xs text-fg-3">
            {missingAuth ? (
              <p className="text-warn">{t('plugin_store.auth_required_hint')}</p>
            ) : null}
            {details.length > 0 ? <p className="wrap-anywhere">{details.join(' · ')}</p> : null}
            {repositoryURL || homepageURL ? (
              <p className="flex flex-wrap gap-x-4 gap-y-1">
                {repositoryURL ? (
                  <a className={LINK} href={repositoryURL} target="_blank" rel="noreferrer">
                    {t('plugin_store.open_repository')}
                  </a>
                ) : null}
                {homepageURL ? (
                  <a className={LINK} href={homepageURL} target="_blank" rel="noreferrer">
                    {t('plugin_store.open_homepage')}
                  </a>
                ) : null}
              </p>
            ) : null}
          </div>
        ) : null}
        {hasMore ? (
          <button
            type="button"
            className="self-start text-xs text-brand-hi underline-offset-4 hover:underline pointer-coarse:min-h-10"
            aria-expanded={expanded}
            aria-controls={expanded ? detailsId : undefined}
            onClick={() => setExpanded(!expanded)}
          >
            {t(
              expanded ? 'plugin_store.description_show_less' : 'plugin_store.description_show_more'
            )}
          </button>
        ) : null}
      </div>

      <div className="flex justify-end max-md:col-start-2 max-md:justify-start">
        {action.kind === 'installed' ? (
          <Button variant="ghost" onClick={action.onConfigure} disabled={action.configureDisabled}>
            {t('plugin_management.edit_config')}
          </Button>
        ) : (
          <Button
            variant="secondary"
            loading={installing}
            disabled={disabled || missingAuth}
            title={missingAuth ? t('plugin_store.auth_required_hint') : undefined}
            onClick={onInstall}
          >
            {action.kind === 'update'
              ? t('plugin_store.update_to', { version: formatPluginVersion(entry.version) })
              : t('plugin_store.install')}
          </Button>
        )}
      </div>
    </div>
  );
}

export function StorePluginRowSkeleton() {
  return (
    <div className={ROW} aria-hidden="true">
      <Skeleton className="size-9" />
      <div className="flex min-w-0 flex-col gap-1.5">
        <Skeleton className="h-3.5 w-1/4" />
        <Skeleton className="h-3 w-2/5" />
        <Skeleton className="h-3 w-3/4" />
      </div>
    </div>
  );
}
