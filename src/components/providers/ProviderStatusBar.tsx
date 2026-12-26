import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import type { StatusBarData } from '@/utils/recentRequests';

/** Healthy is the normal state and stays ink. Only failures get a status colour. */
function blockTone(rate: number): string {
  if (rate === -1) return 'bg-surface-3';
  if (rate >= 0.9) return 'bg-fg-3';
  return rate >= 0.5 ? 'bg-warn' : 'bg-negative';
}

function rateTone(rate: number): string {
  if (rate >= 90) return 'text-fg-1';
  return rate >= 50 ? 'text-warn' : 'text-negative';
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const h = date.getHours().toString().padStart(2, '0');
  const m = date.getMinutes().toString().padStart(2, '0');
  return `${h}:${m}`;
}

function formatSuccessRate(rate: number): string {
  const rounded = rate.toFixed(1);
  return `${rounded.endsWith('.0') ? rounded.slice(0, -2) : rounded}%`;
}

/**
 * Recent requests as a strip of time blocks with the success rate. Pointing at or tapping a
 * block shows its numbers in the line below.
 */
export function ProviderStatusBar({ statusData }: { statusData: StatusBarData }) {
  const { t } = useTranslation();
  const [active, setActive] = useState<number | null>(null);
  const detail = active === null ? undefined : statusData.blockDetails[active];
  const hasData = statusData.totalSuccess + statusData.totalFailure > 0;

  return (
    <div className="flex flex-col gap-1.5 text-xs tabular-nums">
      <div className="flex items-center gap-3">
        <div
          className="flex min-w-0 flex-1"
          onPointerLeave={(event) => {
            // A tap leaves at once. Its numbers stay until the next one.
            if (event.pointerType === 'mouse') setActive(null);
          }}
        >
          {statusData.blockDetails.map((block, index) => (
            <span
              key={index}
              className="flex min-w-0 flex-1 px-px py-1"
              onPointerEnter={() => setActive(index)}
            >
              <span
                className={cn(
                  'h-4 flex-1 rounded-xs',
                  blockTone(block.rate),
                  index === active && 'opacity-60'
                )}
              />
            </span>
          ))}
        </div>
        <span
          className={cn('font-medium', hasData ? rateTone(statusData.successRate) : 'text-fg-3')}
        >
          {hasData ? formatSuccessRate(statusData.successRate) : '–'}
        </span>
      </div>
      <p className="flex min-h-4 flex-wrap gap-x-2 text-fg-3">
        {detail ? (
          <>
            <span>
              {formatTime(detail.startTime)} – {formatTime(detail.endTime)}
            </span>
            {detail.success + detail.failure > 0 ? (
              <>
                <span className="text-fg-1">
                  {t('status_bar.success_short')} {detail.success}
                </span>
                <span className={detail.failure > 0 ? 'text-negative' : undefined}>
                  {t('status_bar.failure_short')} {detail.failure}
                </span>
                <span>({(detail.rate * 100).toFixed(1)}%)</span>
              </>
            ) : (
              <span>{t('status_bar.no_requests')}</span>
            )}
          </>
        ) : null}
      </p>
    </div>
  );
}
