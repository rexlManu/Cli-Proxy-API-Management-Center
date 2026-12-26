import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import type { PluginStoreEntry } from '@/types';
import {
  buildRepositoryURL,
  isDefaultPluginStoreSource,
  isOfficialPlugin,
} from '../pluginResources';
import { formatInstallType, formatPluginVersion, getStoreEntryTitle } from '../pluginStoreEntries';
import { getStoreEntryDisplay } from '../pluginStoreMetadata';
import { PluginLogo } from './PluginRow';
import rowStyles from './PluginRow.module.scss';
import styles from './StorePluginRow.module.scss';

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
    <article className={`${rowStyles.row} ${styles.row}`}>
      <div className={rowStyles.logo} aria-hidden="true">
        <PluginLogo key={logo} src={logo} />
      </div>

      <div className={rowStyles.text}>
        <h2 className={rowStyles.name}>{title}</h2>
        <p className={rowStyles.meta}>
          {meta.length > 0 ? <span>{meta.join(' · ')}</span> : null}
          {!isOfficialPlugin(entry) ? (
            <span className={rowStyles.warning}>{t('plugin_store.badge_untrusted')}</span>
          ) : null}
          {missingAuth ? (
            <span className={rowStyles.warning}>{t('plugin_store.auth_required')}</span>
          ) : null}
        </p>
        {display.description ? (
          <p className={expanded ? styles.description : `${styles.description} ${styles.clamped}`}>
            {display.description}
          </p>
        ) : null}
        {expanded ? (
          <div id={detailsId} className={styles.details}>
            {missingAuth ? <p>{t('plugin_store.auth_required_hint')}</p> : null}
            {details.length > 0 ? <p>{details.join(' · ')}</p> : null}
            {repositoryURL || homepageURL ? (
              <p className={styles.links}>
                {repositoryURL ? (
                  <a href={repositoryURL} target="_blank" rel="noreferrer">
                    {t('plugin_store.open_repository')}
                  </a>
                ) : null}
                {homepageURL ? (
                  <a href={homepageURL} target="_blank" rel="noreferrer">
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
            className={styles.toggle}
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

      <div className={rowStyles.actions}>
        {action.kind === 'installed' ? (
          <Button
            variant="secondary"
            onClick={action.onConfigure}
            disabled={action.configureDisabled}
          >
            {t('plugin_management.edit_config')}
          </Button>
        ) : (
          <Button
            variant={action.kind === 'update' ? 'primary' : 'secondary'}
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
    </article>
  );
}

export function StorePluginRowSkeleton() {
  return (
    <div className={`${rowStyles.row} ${styles.row}`} aria-hidden="true">
      <Skeleton width={40} height={40} />
      <div className={rowStyles.text}>
        <Skeleton width="28%" height={14} />
        <Skeleton width="40%" height={12} />
        <Skeleton width="72%" height={12} />
      </div>
    </div>
  );
}
