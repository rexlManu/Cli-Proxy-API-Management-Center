/**
 * Remaining weekly quota over time: a solid recorded line up to now, then a
 * dashed forecast. Drawn at the real pixel width, so text keeps its size on
 * every screen. No animation, so it never repaints on its own.
 */

import { useEffect, useId, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { valueAt, type SeriesPoint } from '../quotaHistoryModel';
import styles from './QuotaForecastChart.module.scss';

const HEIGHT = 290;
const PAD = { left: 50, right: 2, top: 32, bottom: 34 };
const DEFAULT_WIDTH = 1000;
/** Room one day label needs, such as "Wed 23". */
const LABEL_WIDTH = 54;

interface QuotaForecastChartProps {
  label: string;
  history: readonly SeriesPoint[];
  forecast: readonly SeriesPoint[];
  /** Midnights that bound the days, oldest first. The first and last bound the chart. */
  days: readonly number[];
  nowMs: number;
  nowLabel: string;
  capacity: number;
  color: string;
  formatDay: (dayMs: number) => string;
  /** Text for the hover readout. */
  formatHover: (tMs: number, value: number, projected: boolean) => string;
}

/** Splits a series into runs without gaps, so gaps are drawn as breaks. */
function runs(points: readonly SeriesPoint[]) {
  const out: { tMs: number; value: number }[][] = [[]];
  for (const { tMs, value } of points) {
    if (value === null) out.push([]);
    else out[out.length - 1].push({ tMs, value });
  }
  return out.filter((run) => run.length > 0);
}

export function QuotaForecastChart({
  label,
  history,
  forecast,
  days,
  nowMs,
  nowLabel,
  capacity,
  color,
  formatDay,
  formatHover,
}: QuotaForecastChartProps) {
  const gradientId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [hoverMs, setHoverMs] = useState<number | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  const fromMs = days[0];
  const toMs = days[days.length - 1];
  const plotW = Math.max(1, width - PAD.left - PAD.right);
  const bottom = HEIGHT - PAD.bottom;
  const x = (tMs: number) => PAD.left + ((tMs - fromMs) / (toMs - fromMs)) * plotW;
  const y = (value: number) => bottom - (Math.min(value, capacity) / capacity) * (bottom - PAD.top);
  const line = (run: readonly { tMs: number; value: number }[]) =>
    run.map((p, i) => `${i ? 'L' : 'M'}${x(p.tMs).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const area = (run: readonly { tMs: number; value: number }[]) =>
    `${line(run)}L${x(run[run.length - 1].tMs).toFixed(1)},${bottom}L${x(run[0].tMs).toFixed(1)},${bottom}Z`;

  const labelEvery = Math.ceil(LABEL_WIDTH / (plotW / (days.length - 1)));
  const current = history[history.length - 1]?.value ?? null;

  const projected = hoverMs !== null && hoverMs > nowMs;
  const hoverValue = hoverMs === null ? null : valueAt(projected ? forecast : history, hoverMs);
  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const offset = event.clientX - event.currentTarget.getBoundingClientRect().left - PAD.left;
    const share = Math.min(1, Math.max(0, offset / plotW));
    setHoverMs(fromMs + share * (toMs - fromMs));
  };

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <svg
        viewBox={`0 0 ${width} ${HEIGHT}`}
        height={HEIGHT}
        className={styles.svg}
        role="img"
        aria-label={label}
        onPointerMove={onMove}
        onPointerLeave={() => setHoverMs(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity={0.26} />
            <stop offset="0.8" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>

        {days.slice(1, -1).map((day) => (
          <line
            key={day}
            className={styles.dayLine}
            x1={x(day)}
            x2={x(day)}
            y1={PAD.top}
            y2={bottom}
          />
        ))}
        {[0, capacity / 2, capacity].map((tick) => (
          <g key={tick}>
            <line
              className={styles.grid}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
            />
            <text className={styles.tick} x={PAD.left - 10} y={y(tick) + 4} textAnchor="end">
              {Math.round(tick)}%
            </text>
          </g>
        ))}
        {days.slice(0, -1).map((day, i) =>
          i % labelEvery === 0 ? (
            <text
              key={day}
              className={styles.tick}
              x={(x(day) + x(days[i + 1])) / 2}
              y={bottom + 20}
              textAnchor="middle"
            >
              {formatDay(day)}
            </text>
          ) : null
        )}

        {runs(forecast).map((run) => (
          <g key={run[0].tMs}>
            <path d={area(run)} fill={`url(#${gradientId})`} opacity={0.35} />
            <path d={line(run)} fill="none" stroke={color} strokeWidth={2} strokeDasharray="6 4" />
          </g>
        ))}
        {runs(history).map((run) => (
          <g key={run[0].tMs}>
            <path d={area(run)} fill={`url(#${gradientId})`} />
            <path d={line(run)} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
          </g>
        ))}

        <line className={styles.now} x1={x(nowMs)} x2={x(nowMs)} y1={PAD.top - 8} y2={bottom} />
        <text className={styles.tick} x={x(nowMs)} y={PAD.top - 15} textAnchor="middle">
          {nowLabel}
        </text>
        {current !== null && (
          <circle className={styles.dot} cx={x(nowMs)} cy={y(current)} r={5} fill={color} />
        )}

        {hoverMs !== null && hoverValue !== null && (
          <g>
            <line
              x1={x(hoverMs)}
              x2={x(hoverMs)}
              y1={PAD.top}
              y2={bottom}
              stroke={color}
              strokeOpacity={0.6}
            />
            <circle cx={x(hoverMs)} cy={y(hoverValue)} r={4} fill={color} />
          </g>
        )}
      </svg>
      {hoverMs !== null && hoverValue !== null && (
        <div className={styles.readout}>{formatHover(hoverMs, hoverValue, projected)}</div>
      )}
    </div>
  );
}
