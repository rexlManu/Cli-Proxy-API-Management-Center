import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ayane/badge';
import { Skeleton } from '@/components/ayane/skeleton';
import { Spinner } from '@/components/ayane/spinner';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/Button';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import type { PluginListEntry } from '@/types';
import { getPluginTitle } from '../pluginResources';
import { formatPluginVersion } from '../pluginStoreEntries';
import { PLUGIN_STATUS_LABEL_KEY, PLUGIN_STATUS_TONE, type PluginRowStatus } from '../pluginStatus';
import { PluginLogo } from './PluginLogo';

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

/** On phones the switch stays beside the name and the buttons take the line below. */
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
  const tone = PLUGIN_STATUS_TONE[status];

  return (
    <div
      role="listitem"
      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-4 py-3 md:grid-cols-[auto_minmax(0,1fr)_auto_auto]"
    >
      <PluginLogo key={logo} src={logo} />

      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <h2 className="min-w-0 text-base font-semibold wrap-anywhere text-fg-1">{title}</h2>
          {showStatus ? (
            <Badge role="status" variant={tone === 'warning' ? 'warn' : 'default'}>
              {tone === 'pending' ? <Spinner size="sm" aria-hidden /> : null}
              {t(PLUGIN_STATUS_LABEL_KEY[status])}
            </Badge>
          ) : null}
        </div>
        {meta.length > 0 ? (
          <p className="text-xs wrap-anywhere text-fg-3 tabular-nums">{meta.join(' · ')}</p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 max-md:col-span-2 max-md:col-start-2 max-md:row-start-2">
        {update ? (
          <Button
            variant="secondary"
            loading={update.installing}
            disabled={update.disabled}
            title={update.blockedReason || undefined}
            onClick={update.onUpdate}
          >
            {t('plugin_store.update_to', { version: formatPluginVersion(update.to) })}
          </Button>
        ) : null}
        <Button variant="ghost" onClick={onConfigure} disabled={disabled}>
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
      <span className="flex items-center justify-end max-md:col-start-3 max-md:row-start-1">
        <ToggleSwitch
          checked={checked}
          onChange={onToggle}
          disabled={disabled}
          ariaLabel={`${title}: ${t('plugin_management.enabled')}`}
        />
      </span>
    </div>
  );
}

export function PluginRowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-4 py-3" aria-hidden="true">
      <Skeleton className="size-9" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton className="h-3.5 w-1/3" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>
  );
}
