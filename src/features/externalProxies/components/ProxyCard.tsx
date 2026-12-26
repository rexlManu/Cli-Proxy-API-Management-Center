import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ayane/badge';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ayane/card';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { groupUsage } from '@/features/usage/model';
import { formatCompactNumber } from '@/utils/format';
import { EXTERNAL_USAGE_DAYS, type ExternalSource } from '../useExternalSources';
import { SeatList } from './SeatList';

interface ProxyCardProps {
  source: ExternalSource;
  nowMs: number;
  /** Labels of the API keys that may use this proxy. */
  usedBy: string[];
  /** A change of a proxy is being saved. */
  busy: boolean;
  onToggle: (enabled: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** One other server: what it offers, who may use it, and how much of each seat is used. */
export function ProxyCard({
  source,
  nowMs,
  usedBy,
  busy,
  onToggle,
  onEdit,
  onDelete,
}: ProxyCardProps) {
  const { t } = useTranslation();
  const { proxy, seats, usage } = source;
  const activeSeats = seats?.filter((seat) => !seat.disabled).length;
  const total = usage && groupUsage(usage, () => '')[0];

  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="pb-3">
        <CardTitle className="flex min-w-0 items-center gap-2">
          <button type="button" onClick={onEdit} className="truncate hover:text-brand-hi">
            {proxy.name}
          </button>
          {proxy.disabled ? <Badge>{t('external_proxies.off')}</Badge> : null}
        </CardTitle>
        <CardDescription className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
          <span className="font-mono">{new URL(proxy.base_url).host}</span>
          {activeSeats !== undefined && !proxy.disabled ? (
            <span>{t('external_proxies.seat_count', { value: activeSeats })}</span>
          ) : null}
          <span>{t('external_proxies.model_count', { value: proxy.models.length })}</span>
          {total ? (
            <Link
              to="/usage"
              state={{ source: proxy.id }}
              className="text-brand-hi underline-offset-4 hover:underline pointer-coarse:py-1.5"
            >
              {t('client_keys.usage_total', {
                tokens: formatCompactNumber(total.tokens),
                requests: formatCompactNumber(total.requests),
                value: EXTERNAL_USAGE_DAYS,
              })}
            </Link>
          ) : null}
          {usedBy.length > 0 ? (
            <span className="wrap-anywhere">
              {t('external_proxies.used_by', { names: usedBy.join(', ') })}
            </span>
          ) : (
            <Link
              to="/api-keys"
              className="text-brand-hi underline-offset-4 hover:underline pointer-coarse:py-1.5"
            >
              {t('external_proxies.unused')}
            </Link>
          )}
        </CardDescription>
        <CardAction>
          <ToggleSwitch
            checked={!proxy.disabled}
            disabled={busy}
            ariaLabel={t('row_list.enable', { name: proxy.name })}
            onChange={onToggle}
          />
          <ActionMenu
            label={t('row_list.actions', { name: proxy.name })}
            items={[
              { label: t('common.edit'), onSelect: onEdit },
              { label: t('common.delete'), onSelect: onDelete, danger: true, separated: true },
            ]}
          />
        </CardAction>
      </CardHeader>

      {proxy.disabled ? null : (
        <CardContent className="border-t border-line px-0">
          <SeatList source={source} nowMs={nowMs} />
        </CardContent>
      )}
    </Card>
  );
}
