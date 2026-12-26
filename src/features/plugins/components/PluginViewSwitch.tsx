import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ayane/badge';
import { TabsList, TabsTrigger } from '@/components/ayane/tabs';

interface PluginViewSwitchProps {
  installedCount: number;
  updatesAvailable: boolean;
}

/** Installed or Store. Arrow keys, Home and End move selection and focus. */
export function PluginViewSwitch({ installedCount, updatesAvailable }: PluginViewSwitchProps) {
  const { t } = useTranslation();
  const installed = t('plugin_management.view_installed');
  const counted = installedCount > 0 ? `${installed} (${installedCount})` : installed;

  return (
    <TabsList variant="segmented" activateOnFocus aria-label={t('plugin_management.views_label')}>
      <TabsTrigger
        value="installed"
        aria-label={
          updatesAvailable ? `${counted}, ${t('plugin_management.updates_available')}` : undefined
        }
      >
        {installed}
        {installedCount > 0 ? (
          <Badge size="sm" variant={updatesAvailable ? 'count' : 'default'}>
            {installedCount}
          </Badge>
        ) : null}
      </TabsTrigger>
      <TabsTrigger value="store">{t('plugin_management.view_store')}</TabsTrigger>
    </TabsList>
  );
}
