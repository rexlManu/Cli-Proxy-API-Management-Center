import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { IconPlug } from '@/components/ui/icons';
import { ActionMenu } from '@/features/logs/components/ActionMenu';
import type { PluginListEntry } from '@/types';
import { getPluginTitle } from '../pluginResources';
import { formatPluginVersion } from '../pluginStoreEntries';
import { PLUGIN_STATUS_LABEL_KEY, PLUGIN_STATUS_TONE, type PluginRowStatus } from '../pluginStatus';
import styles from './PluginRow.module.scss';

export function PluginLogo({ src, size = 20 }: { src: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return showImage ? (
    <img src={src} alt="" onError={() => setFailed(true)} />
  ) : (
    <IconPlug size={size} />
  );
}

export interface PluginRowUpdate {
  from: string;
  to: string;
  /** Why the update cannot start (missing store auth), shown as the button's tooltip. */
  blockedReason: string;
  installing: boolean;
  disabled: boolean;
  onUpdate: () => void;
}

interface PluginRowProps {
  plugin: PluginListEntry;
  logo: string;
  status: PluginRowStatus;
  checked: boolean;
  disabled: boolean;
  update: PluginRowUpdate | null;
  onToggle: (enabled: boolean) => void;
  onConfigure: () => void;
  onDelete: () => void;
}

export function PluginRow({
  plugin,
  logo,
  status,
  checked,
  disabled,
  update,
  onToggle,
  onConfigure,
  onDelete,
}: PluginRowProps) {
  const { t } = useTranslation();
  const title = getPluginTitle(plugin);
  const version = update?.from || plugin.metadata?.version.trim();
  const github = plugin.metadata?.githubRepository.trim();
  const meta = [
    version ? formatPluginVersion(version) : '',
    title !== plugin.id ? plugin.id : '',
    plugin.metadata?.author.trim() ?? '',
  ].filter(Boolean);
  // The switch says on or off and the page says when all plugins are off; the rest needs a word.
  const showStatus = !['active', 'disabled', 'paused'].includes(status);

  return (
    <article className={styles.row}>
      <div className={styles.logo} aria-hidden="true">
        <PluginLogo key={logo} src={logo} />
      </div>

      <div className={styles.text}>
        <h2 className={styles.name}>{title}</h2>
        <p className={styles.meta}>
          {showStatus ? (
            <span
              className={
                PLUGIN_STATUS_TONE[status] === 'warning' ? styles.warning : styles.statusText
              }
              role="status"
            >
              {t(PLUGIN_STATUS_LABEL_KEY[status])}
            </span>
          ) : null}
          {meta.length > 0 ? <span>{meta.join(' · ')}</span> : null}
        </p>
      </div>

      <div className={styles.actions}>
        {update ? (
          <Button
            loading={update.installing}
            disabled={update.disabled}
            title={update.blockedReason || undefined}
            onClick={update.onUpdate}
          >
            {t('plugin_store.update_to', { version: formatPluginVersion(update.to) })}
          </Button>
        ) : null}
        <Button variant="secondary" onClick={onConfigure} disabled={disabled}>
          {t('plugin_management.edit_config')}
        </Button>
        <ActionMenu
          label={t('plugin_management.more_actions', { name: title })}
          items={[
            ...(github ? [{ label: t('plugin_management.open_repository'), href: github }] : []),
            {
              label: t('plugin_management.delete_plugin'),
              danger: true,
              disabled,
              onSelect: onDelete,
            },
          ]}
        />
      </div>
      <span className={styles.toggle}>
        <ToggleSwitch
          checked={checked}
          onChange={onToggle}
          disabled={disabled}
          ariaLabel={`${title}: ${t('plugin_management.enabled')}`}
        />
      </span>
    </article>
  );
}

export function PluginRowSkeleton() {
  return (
    <div className={styles.row} aria-hidden="true">
      <Skeleton width={40} height={40} />
      <div className={styles.text}>
        <Skeleton width="32%" height={14} />
        <Skeleton width="48%" height={12} />
      </div>
    </div>
  );
}
