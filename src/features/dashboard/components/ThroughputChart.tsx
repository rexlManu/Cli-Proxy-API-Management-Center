import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { TRAFFIC_BUCKET_MINUTES, type TrafficWindow } from '../types';
import { axisMax } from '../utils';
import styles from './ThroughputChart.module.scss';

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
    <figure className={styles.chart}>
      <div className={styles.yAxis} aria-hidden="true">
        {ticks.map((ratio) => (
          <span key={ratio} style={{ bottom: `${ratio * 100}%` }}>
            {Math.round(scaleMax * ratio).toLocaleString()}
          </span>
        ))}
      </div>

      <div className={styles.canvas}>
        {ticks.map((ratio) => (
          <span
            key={ratio}
            className={styles.gridline}
            style={{ bottom: `${ratio * 100}%` }}
            aria-hidden="true"
          />
        ))}

        <div
          ref={columnsRef}
          className={styles.columns}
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
              className={styles.column}
              data-active={activeIndex === index || undefined}
            >
              {index === peakIndex && (
                <span
                  className={styles.peak}
                  style={{ bottom: `${(peakTotal / scaleMax) * 100}%` }}
                >
                  {peakTotal.toLocaleString()}
                </span>
              )}
              <span
                className={styles.failure}
                style={{ height: `${(bucket.failed / scaleMax) * 100}%` }}
              />
              <span
                className={styles.success}
                style={{ height: `${(bucket.success / scaleMax) * 100}%` }}
              />
            </div>
          ))}
        </div>

        {total === 0 && <p className={styles.noRequests}>{t('status_bar.no_requests')}</p>}

        {active && (
          <div
            className={styles.tooltip}
            style={{ left: `${activeCenter}%`, transform: `translateX(-${activeCenter}%)` }}
            aria-hidden="true"
          >
            <b>{bucketRangeLabel(active.time, activeIndex!, count)}</b>
            {active.success + active.failed === 0 && <span>{t('status_bar.no_requests')}</span>}
            {active.success > 0 && (
              <span>
                <i className={styles.success} aria-hidden="true" />
                {t('stats.success')} <b>{active.success.toLocaleString()}</b>
              </span>
            )}
            {active.failed > 0 && (
              <span>
                <i className={styles.failure} aria-hidden="true" />
                {t('stats.failure')} <b>{active.failed.toLocaleString()}</b>
              </span>
            )}
          </div>
        )}
      </div>

      <div className={styles.xAxis} aria-hidden="true">
        {labelled.map((index) => (
          <span key={index} style={{ left: `${((index + 0.5) / count) * 100}%` }}>
            {bucketStartLabel(buckets[index]?.time, index, count)}
          </span>
        ))}
      </div>
    </figure>
  );
}
