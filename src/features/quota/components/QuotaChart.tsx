/**
 * One line over time: recorded as a solid line with a soft fade, projected as a dashed one,
 * with a dot for now. Hover, tap or the arrow keys read a point. Drawn at the real pixel
 * width, so text keeps its size on every screen.
 */

import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { valueAt, type SeriesPoint } from '../quotaHistoryModel';

const HEIGHT = 168;
const PAD = { left: 42, right: 4, top: 22, bottom: 24 };
const DEFAULT_WIDTH = 540;
/** Room one label on the time axis needs, such as "Wed 23" or "10:30 AM". */
const LABEL_WIDTH = 62;
/** Presses of an arrow key from one end to the other. */
const KEY_STEPS = 56;

interface QuotaChartProps {
  label: string;
  recorded: readonly SeriesPoint[];
  projected?: readonly SeriesPoint[];
  fromMs: number;
  toMs: number;
  nowMs: number;
  nowLabel: string;
  yMax: number;
  /** Where the labels of the time axis are centred. */
  ticks: readonly number[];
  formatX: (tMs: number) => string;
  formatY: (value: number) => string;
  /** Text for the readout. */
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
  ticks,
  formatX,
  formatY,
  formatHover,
}: QuotaChartProps) {
  const fadeId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [readMs, setReadMs] = useState<number | null>(null);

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
  const line = (run: { tMs: number; value: number }[]) =>
    run
      .map(({ tMs, value }, i) => `${i ? 'L' : 'M'}${x(tMs).toFixed(1)},${y(value).toFixed(1)}`)
      .join('');
  const path = (points: readonly SeriesPoint[]) => runs(points).map(line).join('');
  const area = (points: readonly SeriesPoint[]) =>
    runs(points)
      .map(
        (run) =>
          `${line(run)}L${x(run[run.length - 1].tMs).toFixed(1)},${bottom}L${x(run[0].tMs).toFixed(1)},${bottom}Z`
      )
      .join('');

  const labelEvery = Math.max(1, Math.ceil((ticks.length * LABEL_WIDTH) / plotW));
  // A label close to an edge is aligned with it, so it is not cut off.
  const anchor = (at: number) =>
    at < LABEL_WIDTH / 2 ? 'start' : at > width - LABEL_WIDTH / 2 ? 'end' : 'middle';

  const latest = valueAt(recorded, nowMs);
  const isProjected = readMs !== null && readMs > nowMs;
  const readValue = readMs === null ? null : valueAt(isProjected ? projected : recorded, readMs);

  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const offset = event.clientX - event.currentTarget.getBoundingClientRect().left - PAD.left;
    setReadMs(fromMs + Math.min(1, Math.max(0, offset / plotW)) * (toMs - fromMs));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = (toMs - fromMs) / KEY_STEPS;
    const from = readMs ?? nowMs;
    const next = {
      ArrowLeft: Math.max(fromMs, from - step),
      ArrowRight: Math.min(toMs, from + step),
      Home: fromMs,
      End: toMs,
      Escape: null,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setReadMs(next);
  };

  return (
    <div
      ref={wrapRef}
      role="group"
      aria-label={label}
      tabIndex={0}
      className="relative min-w-0 touch-pan-y rounded-xs outline-offset-4"
      onPointerMove={onPointer}
      onPointerDown={onPointer}
      // A tap keeps its readout until the focus moves on.
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') setReadMs(null);
      }}
      onBlur={() => setReadMs(null)}
      onKeyDown={onKeyDown}
    >
      <svg
        viewBox={`0 0 ${width} ${HEIGHT}`}
        height={HEIGHT}
        className="w-full text-2xs tabular-nums"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={fadeId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--brand-hi)" stopOpacity={0.18} />
            <stop offset="100%" stopColor="var(--brand-hi)" stopOpacity={0} />
          </linearGradient>
        </defs>
        {[0, yMax / 2, yMax].map((guide) => (
          <g key={guide}>
            <line x1={PAD.left} x2={right} y1={y(guide)} y2={y(guide)} stroke="var(--line)" />
            <text x={PAD.left - 8} y={y(guide) + 4} textAnchor="end" fill="var(--text-3)">
              {formatY(guide)}
            </text>
          </g>
        ))}
        {ticks.map((tick, i) =>
          i % labelEvery === 0 ? (
            <text
              key={tick}
              x={x(tick)}
              y={HEIGHT - 6}
              textAnchor={anchor(x(tick))}
              fill="var(--text-3)"
            >
              {formatX(tick)}
            </text>
          ) : null
        )}

        <path d={area(recorded)} fill={`url(#${fadeId})`} />
        <path d={area(projected)} fill={`url(#${fadeId})`} opacity={0.5} />
        <path
          d={path(projected)}
          fill="none"
          stroke="var(--brand-hi)"
          strokeWidth={1.5}
          strokeDasharray="4 4"
          opacity={0.8}
        />
        <path
          d={path(recorded)}
          fill="none"
          stroke="var(--brand-hi)"
          strokeWidth={1.75}
          strokeLinejoin="round"
        />

        {projected.length > 0 ? (
          <>
            <line
              x1={x(nowMs)}
              x2={x(nowMs)}
              y1={PAD.top - 6}
              y2={bottom}
              stroke="var(--line-3)"
              strokeDasharray="3 3"
            />
            <text x={x(nowMs)} y={PAD.top - 10} textAnchor={anchor(x(nowMs))} fill="var(--text-3)">
              {nowLabel}
            </text>
          </>
        ) : null}
        {latest === null ? null : (
          <circle cx={x(nowMs)} cy={y(latest)} r={3.5} fill="var(--brand-hi)" />
        )}

        {readMs !== null && readValue !== null ? (
          <>
            <line x1={x(readMs)} x2={x(readMs)} y1={PAD.top} y2={bottom} stroke="var(--line-3)" />
            <circle cx={x(readMs)} cy={y(readValue)} r={3.5} fill="var(--brand-hi)" />
          </>
        ) : null}
      </svg>
      <div aria-live="polite">
        {readMs !== null && readValue !== null ? (
          <p
            className="pointer-events-none absolute top-0 ay-float px-2 py-1 text-xs whitespace-nowrap text-fg-1 tabular-nums"
            style={
              x(readMs) > width / 2 ? { right: width - x(readMs) + 8 } : { left: x(readMs) + 8 }
            }
          >
            {formatHover(readMs, readValue, isProjected)}
          </p>
        ) : null}
      </div>
    </div>
  );
}
