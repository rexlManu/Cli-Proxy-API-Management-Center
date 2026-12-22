/**
 * Small SVG line chart for the drain rate, with a hover readout. No animation,
 * so it never repaints on its own.
 */

import { useState } from 'react';
import type { PointerEvent } from 'react';
import type { SeriesPoint } from '../quotaHistoryModel';
import styles from './QuotaHistoryChart.module.scss';

const WIDTH = 1000;
const HEIGHT = 240;
const PAD = { left: 46, right: 8, top: 10, bottom: 26 };

interface QuotaHistoryChartProps {
  label: string;
  history: readonly SeriesPoint[];
  fromMs: number;
  toMs: number;
  yMax: number;
  color: string;
  formatY: (value: number) => string;
  formatX: (tMs: number) => string;
  /** Text for the hover readout. */
  formatHover: (point: SeriesPoint) => string;
}

/** Splits a series into runs without gaps, so gaps are drawn as breaks. */
function runs(points: readonly SeriesPoint[]): SeriesPoint[][] {
  const out: SeriesPoint[][] = [];
  let run: SeriesPoint[] = [];
  for (const p of points) {
    if (p.value === null) {
      if (run.length) out.push(run);
      run = [];
    } else {
      run.push(p);
    }
  }
  if (run.length) out.push(run);
  return out;
}

export function QuotaHistoryChart({
  label,
  history,
  fromMs,
  toMs,
  yMax,
  color,
  formatY,
  formatX,
  formatHover,
}: QuotaHistoryChartProps) {
  const [hover, setHover] = useState<SeriesPoint | null>(null);

  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (tMs: number) => PAD.left + ((tMs - fromMs) / (toMs - fromMs)) * plotW;
  const y = (value: number) => PAD.top + (1 - Math.min(value, yMax) / yMax) * plotH;
  const path = (run: readonly SeriesPoint[]) =>
    run
      .map((p, i) => `${i ? 'L' : 'M'}${x(p.tMs).toFixed(1)},${y(p.value ?? 0).toFixed(1)}`)
      .join('');

  const yTicks = [0, 1, 2, 3, 4].map((i) => (yMax * i) / 4);
  const xTicks = [0, 1, 2, 3, 4].map((i) => fromMs + ((toMs - fromMs) * i) / 4);

  const selectable = history.filter((p) => p.value !== null);
  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const tMs =
      fromMs +
      ((((event.clientX - box.left) / box.width) * WIDTH - PAD.left) / plotW) * (toMs - fromMs);
    let best: SeriesPoint | null = null;
    for (const candidate of selectable) {
      if (!best || Math.abs(candidate.tMs - tMs) < Math.abs(best.tMs - tMs)) best = candidate;
    }
    setHover(best);
  };

  return (
    <div className={styles.wrap}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className={styles.svg}
        role="img"
        aria-label={label}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              className={styles.grid}
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
            />
            <text className={styles.tick} x={PAD.left - 8} y={y(tick) + 4} textAnchor="end">
              {formatY(tick)}
            </text>
          </g>
        ))}
        {xTicks.map((tick, i) => (
          <text
            key={tick}
            className={styles.tick}
            x={x(tick)}
            y={HEIGHT - 6}
            textAnchor={i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}
          >
            {formatX(tick)}
          </text>
        ))}
        {runs(history).map((run) => (
          <g key={run[0].tMs}>
            <path
              d={`${path(run)}L${x(run[run.length - 1].tMs)},${y(0)}L${x(run[0].tMs)},${y(0)}Z`}
              fill={color}
              fillOpacity={0.12}
            />
            <path d={path(run)} fill="none" stroke={color} strokeWidth={2} />
          </g>
        ))}
        {hover && hover.value !== null && (
          <g>
            <line
              className={styles.cursor}
              x1={x(hover.tMs)}
              x2={x(hover.tMs)}
              y1={PAD.top}
              y2={PAD.top + plotH}
              stroke={color}
            />
            <circle cx={x(hover.tMs)} cy={y(hover.value)} r={4} fill={color} />
          </g>
        )}
      </svg>
      {hover && <div className={styles.readout}>{formatHover(hover)}</div>}
    </div>
  );
}
