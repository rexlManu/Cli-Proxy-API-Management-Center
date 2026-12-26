import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { TRAFFIC_BUCKET_MINUTES, type TrafficWindow } from '../types';
import { axisMax } from '../utils';

/** 纵轴刻度条数（含 0），即 TICK_COUNT - 1 个间隔 */
const TICK_COUNT = 3;

/**
 * 桶时间标签。后端返回的是服务器本地时间字符串（"15:04-15:14"），
 * 优先使用它，而不是用浏览器时钟反推，避免时区不一致。
 */
function bucketRangeLabel(time: string | undefined, index: number, count: number): string {
  if (time) return time;
  const minutesAgo = (count - index) * TRAFFIC_BUCKET_MINUTES;
  return `-${minutesAgo}m`;
}

function bucketStartLabel(time: string | undefined, index: number, count: number): string {
  const label = bucketRangeLabel(time, index, count);
  return time ? label.split('-')[0].trim() || label : label;
}

interface ThroughputChartProps {
  traffic: TrafficWindow;
}

/** Requests per ten minutes. Point at a column, or focus the chart and use the arrow keys. */
export function ThroughputChart({ traffic }: ThroughputChartProps) {
  const { t } = useTranslation();
  const columnsRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const { buckets, totalSuccess, totalFailure, total, peakIndex, peakTotal } = traffic;
  const count = buckets.length;
  const scaleMax = axisMax(peakTotal, TICK_COUNT - 1);
  const ticks = Array.from({ length: TICK_COUNT }, (_, index) => index / (TICK_COUNT - 1));
  const labelled = [...new Set([0, Math.floor((count - 1) / 2), count - 1])];

  const summary = t('dashboard.traffic_chart_summary', {
    total,
    success: totalSuccess,
    failed: totalFailure,
    minutes: traffic.windowMinutes,
  });

  // Move and press only: a page that loads under a resting mouse must not open the tooltip.
  const pointAt = (event: PointerEvent) => {
    const rect = columnsRef.current?.getBoundingClientRect();
    if (!rect?.width) return;
    const index = Math.floor(((event.clientX - rect.left) / rect.width) * count);
    setActiveIndex(Math.max(0, Math.min(count - 1, index)));
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const current = activeIndex ?? count;
    const next = {
      ArrowLeft: Math.max(0, current - 1),
      ArrowRight: Math.min(count - 1, current + 1),
      Home: 0,
      End: count - 1,
      Escape: null,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActiveIndex(next);
  };

  const describe = (index: number) => {
    const { time, success, failed } = buckets[index];
    return [
      bucketRangeLabel(time, index, count),
      `${t('stats.success')} ${success}`,
      `${t('stats.failure')} ${failed}`,
    ].join(', ');
  };

  const active = activeIndex === null ? undefined : buckets[activeIndex];
  const activeCenter = activeIndex === null ? 0 : ((activeIndex + 0.5) / count) * 100;

  return (
    <figure className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1.5 pt-4">
      <div className="relative h-28 w-8" aria-hidden="true">
        {ticks.map((ratio) => (
          <span
            key={ratio}
            className="absolute right-0 translate-y-1/2 text-2xs text-fg-3 tabular-nums"
            style={{ bottom: `${ratio * 100}%` }}
          >
            {Math.round(scaleMax * ratio).toLocaleString()}
          </span>
        ))}
      </div>

      <div className="relative h-28">
        {ticks.map((ratio) => (
          <span
            key={ratio}
            className="absolute inset-x-0 border-b border-line"
            style={{ bottom: `${ratio * 100}%` }}
            aria-hidden="true"
          />
        ))}

        <div
          ref={columnsRef}
          className="relative flex h-full touch-pan-y ay-draw-in gap-0.5 motion-reduce:animate-none"
          role="slider"
          aria-label={summary}
          aria-valuemin={1}
          aria-valuemax={count}
          aria-valuenow={(activeIndex ?? count - 1) + 1}
          aria-valuetext={describe(activeIndex ?? count - 1)}
          tabIndex={0}
          onPointerMove={pointAt}
          onPointerDown={pointAt}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') setActiveIndex(null);
          }}
          onBlur={() => setActiveIndex(null)}
          onKeyDown={handleKeyDown}
        >
          {buckets.map((bucket, index) => (
            <div
              key={bucket.time ?? index}
              className={cn(
                'relative flex min-w-0 flex-1 flex-col justify-end',
                activeIndex === index && 'bg-glint'
              )}
            >
              {index === peakIndex && (
                <span
                  className="absolute left-1/2 -translate-x-1/2 text-2xs text-fg-3 tabular-nums"
                  style={{ bottom: `${(peakTotal / scaleMax) * 100}%` }}
                >
                  {peakTotal.toLocaleString()}
                </span>
              )}
              {bucket.success + bucket.failed === 0 && <span className="h-0.5 bg-line-2" />}
              <span
                className="rounded-t-xs bg-negative"
                style={{ height: `${(bucket.failed / scaleMax) * 100}%` }}
              />
              <span
                className={cn('bg-brand', bucket.failed === 0 && 'rounded-t-xs')}
                style={{ height: `${(bucket.success / scaleMax) * 100}%` }}
              />
            </div>
          ))}
        </div>

        {total === 0 && (
          <p className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-fg-3">
            {t('status_bar.no_requests')}
          </p>
        )}

        {active && (
          <div
            className="pointer-events-none absolute bottom-full z-10 flex flex-col gap-0.5 ay-float rounded-sm px-2.5 py-1.5 text-xs whitespace-nowrap text-fg-2 tabular-nums"
            style={{ left: `${activeCenter}%`, transform: `translateX(-${activeCenter}%)` }}
            aria-hidden="true"
          >
            <span className="text-fg-3">{bucketRangeLabel(active.time, activeIndex!, count)}</span>
            {active.success + active.failed === 0 && <span>{t('status_bar.no_requests')}</span>}
            {active.success > 0 && (
              <span className="flex items-center gap-1.5">
                <i className="size-2 rounded-xs bg-brand" />
                {t('stats.success')} <b className="ml-auto">{active.success.toLocaleString()}</b>
              </span>
            )}
            {active.failed > 0 && (
              <span className="flex items-center gap-1.5">
                <i className="size-2 rounded-xs bg-negative" />
                {t('stats.failure')} <b className="ml-auto">{active.failed.toLocaleString()}</b>
              </span>
            )}
          </div>
        )}
      </div>

      <div className="relative col-start-2 h-4" aria-hidden="true">
        {labelled.map((index) => (
          <span
            key={index}
            className="absolute text-2xs text-fg-3 tabular-nums"
            style={{
              left: `${((index + 0.5) / count) * 100}%`,
              transform: `translateX(-${((index + 0.5) / count) * 100}%)`,
            }}
          >
            {bucketStartLabel(buckets[index]?.time, index, count)}
          </span>
        ))}
      </div>
    </figure>
  );
}
