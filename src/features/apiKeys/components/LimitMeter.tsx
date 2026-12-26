import { useTranslation } from 'react-i18next';
import { Progress, ProgressLabel } from '@/components/ayane/progress';
import { formatRelativeInstant } from '@/utils/quota/relativeTime';
import { percent, type KeyLimitLine } from '../model';

/** Share of a limit from which its bar needs attention, as in `QuotaBar`. */
const HIGH_SHARE = 90;

interface LimitMeterProps {
  line: KeyLimitLine;
  providerName: (provider: string) => string;
  nowMs: number;
}

/** One limit of a key. The track ends at the limit, so a full bar means the key is stopped. */
export function LimitMeter({ line, providerName, nowMs }: LimitMeterProps) {
  const { t, i18n } = useTranslation();
  const { field, provider, value, limit, reached, resetAt } = line;
  const share = Math.min(100, (value / limit) * 100);
  const text =
    provider === null
      ? t('client_keys.up_to', { limit: percent(limit) })
      : t('client_keys.of_limit', { value: percent(value), limit: percent(limit) });

  return (
    <li>
      <Progress
        value={share}
        tone={share >= HIGH_SHARE ? 'negative' : 'neutral'}
        getAriaValueText={() => text}
        className="@4xl:flex-nowrap @4xl:items-center"
      >
        <ProgressLabel className="min-w-0 @4xl:w-44 @4xl:shrink-0">
          {[provider && providerName(provider), t(`client_keys.line_${field}`)]
            .filter(Boolean)
            .join(' · ')}
        </ProgressLabel>
        <span
          data-reached={reached || undefined}
          className="ml-auto text-xs font-medium text-fg-1 data-reached:text-negative @4xl:order-last @4xl:w-22 @4xl:shrink-0 @4xl:text-right"
        >
          {text}
        </span>
      </Progress>
      {reached ? (
        <p className="text-xs text-negative @max-4xl:mt-1">
          {t('client_keys.limit_reached')}
          {resetAt
            ? ` · ${t('client_keys.resets', {
                time: formatRelativeInstant(resetAt * 1000, nowMs, i18n.language),
              })}`
            : ''}
        </p>
      ) : null}
    </li>
  );
}
