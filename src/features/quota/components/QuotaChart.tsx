/**
 * One line over time: recorded as a solid line, projected as a dashed one, with a marker for
 * now. Drawn at the real pixel width, so text keeps its size on every screen.
 */

import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { valueAt, type SeriesPoint } from '../quotaHistoryModel';
import styles from './QuotaChart.module.scss';

const HEIGHT = 150;
const PAD = { left: 42, right: 4, top: 22, bottom: 24 };
const DEFAULT_WIDTH = 540;
/** Room one label on the time axis needs, such as "Wed 23" or "10:30 AM". */
const LABEL_WIDTH = 62;

interface QuotaChartProps {
  label: string;
  recorded: readonly SeriesPoint[];
  projected?: readonly SeriesPoint[];
  fromMs: number;
  toMs: number;
  nowMs: number;
  nowLabel: string;
  yMax: number;
  color: string;
  /** Where the labels of the time axis are centred. */
  ticks: readonly number[];
  formatX: (tMs: number) => string;
  formatY: (value: number) => string;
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

export function QuotaChart({
  label,
  recorded,
  projected = [],
  fromMs,
  toMs,
  nowMs,
  nowLabel,
  yMax,
  color,
  ticks,
  formatX,
  formatY,
  formatHover,
}: QuotaChartProps) {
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

  const right = width - PAD.right;
  const plotW = Math.max(1, right - PAD.left);
  const bottom = HEIGHT - PAD.bottom;
  const x = (tMs: number) => PAD.left + ((tMs - fromMs) / (toMs - fromMs)) * plotW;
  const y = (value: number) => bottom - (Math.min(value, yMax) / yMax) * (bottom - PAD.top);
  const path = (points: readonly SeriesPoint[]) =>
    runs(points)
      .flatMap((run) =>
        run.map(
          (point, i) => `${i ? 'L' : 'M'}${x(point.tMs).toFixed(1)},${y(point.value).toFixed(1)}`
        )
      )
      .join('');

  const labelEvery = Math.max(1, Math.ceil((ticks.length * LABEL_WIDTH) / plotW));
  // A label close to an edge is aligned with it, so it is not cut off.
  const anchor = (at: number) =>
    at < LABEL_WIDTH / 2 ? 'start' : at > width - LABEL_WIDTH / 2 ? 'end' : 'middle';

  const isProjected = hoverMs !== null && hoverMs > nowMs;
  const hoverValue = hoverMs === null ? null : valueAt(isProjected ? projected : recorded, hoverMs);
  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const offset = event.clientX - event.currentTarget.getBoundingClientRect().left - PAD.left;
    setHoverMs(fromMs + Math.min(1, Math.max(0, offset / plotW)) * (toMs - fromMs));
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
        {[0, yMax].map((tick) => (
          <g key={tick}>
            <line className={styles.grid} x1={PAD.left} x2={right} y1={y(tick)} y2={y(tick)} />
            <text className={styles.tick} x={PAD.left - 8} y={y(tick) + 4} textAnchor="end">
              {formatY(tick)}
            </text>
          </g>
        ))}
        {ticks.map((tick, i) =>
          i % labelEvery === 0 ? (
            <text
              key={tick}
              className={styles.tick}
              x={x(tick)}
              y={HEIGHT - 6}
              textAnchor={anchor(x(tick))}
            >
              {formatX(tick)}
            </text>
          ) : null
        )}

        <line className={styles.now} x1={x(nowMs)} x2={x(nowMs)} y1={PAD.top - 6} y2={bottom} />
        <text
          className={styles.nowLabel}
          x={x(nowMs)}
          y={PAD.top - 10}
          textAnchor={anchor(x(nowMs))}
        >
          {nowLabel}
        </text>

        <path className={styles.line} d={path(projected)} stroke={color} strokeDasharray="5 4" />
        <path className={styles.line} d={path(recorded)} stroke={color} />

        {hoverMs !== null && hoverValue !== null && (
          <circle className={styles.point} cx={x(hoverMs)} cy={y(hoverValue)} r={4} fill={color} />
        )}
      </svg>
      {hoverMs !== null && hoverValue !== null && (
        <div
          className={styles.readout}
          style={x(hoverMs) > width / 2 ? { left: PAD.left } : { right: PAD.right }}
        >
          {formatHover(hoverMs, hoverValue, isProjected)}
        </div>
      )}
    </div>
  );
}
