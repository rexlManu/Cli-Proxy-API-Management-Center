/**
 * Quota windows timeline.
 *
 * The cards answer "how much is left"; this answers "when does it come back,
 * and does it all come back at once". Four credentials resetting the same
 * evening is a very different position from four staggered across a week, and
 * no per-card percentage shows that.
 *
 * All projection maths lives in quotaTimelineModel.ts — this file is layout
 * only. (The model is named ...Model rather than matching this component,
 * because a case-insensitive filesystem cannot hold both QuotaTimeline.tsx and
 * quotaTimeline.ts.)
 */

import { useMemo, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Button } from '@/components/ayane/button';
import { Card, CardContent, CardFooter } from '@/components/ayane/card';
import { SegmentedControl } from '@/components/ayane/toggle-group';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { formatRelativeInstant } from '@/utils/quota';
import { getQuotaCacheKey, getQuotaDisplayName } from '@/utils/quota/identity';
import { useNow } from '@/hooks/useNow';
import { IconChevronLeft } from '@/components/ui/icons';
import { InfoTip, Tooltip } from '@/components/ui/Tooltip';
import { quotaAccountName } from '../ledger';
import {
  buildTimelineLanes,
  laneHasWindow,
  projectLane,
  projectResetCredits,
  timelineCells,
  timelineSpan,
  HOUR_MS,
} from '../quotaTimelineModel';
import type { TimelineLane, TimelineMode } from '../quotaTimelineModel';
import type { QuotaFileEntry } from '../logic';
import type { QuotaCardState } from '../providers';
import { resolveAntigravityGroupLabelKey } from '../providers/antigravity/labels';

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

const pad = (value: number) => String(value).padStart(2, '0');
const formatDay = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
};
const formatTime = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const formatInstant = (ms: number) => `${formatDay(ms)} ${formatTime(ms)}`;

/**
 * Every row has the same columns, so its bars start at the same place: the point of the chart
 * is comparing when lanes end. Squeezed further the bars are unreadable, so it scrolls.
 */
const LANE_GRID =
  'grid min-w-[42.5rem] grid-cols-[8.75rem_minmax(0,1fr)] md:min-w-0 md:grid-cols-[12rem_minmax(0,1fr)]';

const WINDOW_STATES = {
  live: 'bg-brand-a16 text-fg-1',
  next: 'bg-surface-3 text-fg-2',
  past: 'bg-surface-2 text-fg-3',
} as const;

export interface QuotaTimelineProps {
  entries: QuotaFileEntry[];
  /**
   * Quota state for an entry. An entry carries only the file and its provider —
   * loaded quota lives in the store — so the lookup is injected rather than read
   * off the entry, and lanes see exactly what the cards see.
   */
  quotaFor: (entry: QuotaFileEntry) => QuotaCardState | undefined;
  displayNameFor: (name: string) => string;
  /** Injectable for tests/screenshots; defaults to the real clock. */
  now?: number;
  /** Injectable initial zoom for tests/screenshots; defaults to the weekly view. */
  initialMode?: TimelineMode;
  /** Injectable initial date offset for tests/screenshots; defaults to the current period. */
  initialOffset?: number;
}

export function QuotaTimeline({
  entries,
  quotaFor,
  displayNameFor,
  now: nowProp,
  initialMode = 'weekly',
  initialOffset = 0,
}: QuotaTimelineProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<TimelineMode>(initialMode);
  const [offset, setOffset] = useState(initialOffset);

  // The clock has to advance on its own: bars are classified past/live/next
  // against it and the marker is positioned by it, so a long-lived tab would
  // quietly go stale. Shared app-wide so the cards above tick in lockstep with
  // the chart rather than each running its own timer.
  const tick = useNow(nowProp === undefined); // fixed clock: tests and screenshots
  const now = nowProp ?? tick;

  const span = useMemo(() => timelineSpan(mode, offset, now), [mode, offset, now]);
  const todayLabel = t('quota_management.windows_today');
  // This button doubles as the selected-period indicator and the shortcut back
  // to the current period. Keeping its visible text hard-coded to "Today" made
  // successful previous/next navigation look as though the date never changed.
  const navigationLabel = offset === 0 ? todayLabel : formatDay(span.startMs);

  const laneInputs = useMemo(
    () =>
      entries.map((entry) => {
        // The account as its row names it.
        const identity = deriveAuthFileIdentity(entry.file);
        const name =
          identity.kind === 'fileName' ? getQuotaDisplayName(entry.file) : identity.primary;
        return {
          name: getQuotaCacheKey(entry.file),
          displayName: displayNameFor(name),
          provider: entry.type,
          quota: quotaFor(entry),
        };
      }),
    [entries, quotaFor, displayNameFor]
  );

  // Keep the timeline hidden until at least one loaded credential exposes a
  // real quota window. Once there is timeline data, however, changing zoom must
  // never remove the whole panel just because that mode has no matching lanes.
  const hasAnyLane = useMemo(
    () => laneInputs.some((input) => buildTimelineLanes(input).some(laneHasWindow)),
    [laneInputs]
  );

  const lanes = useMemo(
    () =>
      laneInputs
        .flatMap((input) =>
          buildTimelineLanes(
            {
              ...input,
              // Select a window independently within each quota group.
              // Session mode must not reinterpret longer periods as 5-hour resets.
              maxPeriodHours: mode === 'session' ? 5 : span.days * 24,
            },
            (label) => {
              const key = resolveAntigravityGroupLabelKey(label);
              return key ? t(`antigravity_quota.${key}`, { defaultValue: label }) : label;
            }
          )
        )
        .filter((lane) => laneHasWindow(lane) && (mode !== 'session' || lane.periodHours === 5)),
    [laneInputs, mode, span.days, t]
  );

  /** Weekly: one cell per day. Session: one per 6 hours. */
  const cells = useMemo(() => {
    const zoomed = mode === 'session';
    const todayStart = new Date(now).setHours(0, 0, 0, 0);

    return timelineCells(mode, span).map(({ at, durationMs }, index) => {
      const date = new Date(at);
      const isDayStart = !zoomed || index % 4 === 0;
      return {
        at,
        durationMs,
        isDayStart,
        isToday: new Date(at).setHours(0, 0, 0, 0) === todayStart,
        weekday: t(`quota_management.weekday_${WEEKDAY_KEYS[date.getDay()]}`, {
          defaultValue: WEEKDAY_KEYS[date.getDay()],
        }),
        label: isDayStart ? formatDay(at) : `${pad(date.getHours())}:00`,
      };
    });
  }, [mode, span, now, t]);

  // Only draw the marker when the current moment is actually on screen.
  const nowPercent =
    now >= span.startMs && now < span.endMs
      ? ((now - span.startMs) / (span.endMs - span.startMs)) * 100
      : null;

  if (!hasAnyLane) return null;

  const windowsTitle = t('quota_management.windows_title');
  // How the bars are drawn: occasional knowledge, so it sits behind the title, not under the chart.
  const chartNote =
    mode === 'weekly'
      ? t('quota_management.windows_note_weekly')
      : t('quota_management.windows_note_session');

  const hasResetCredits = lanes.some(
    (lane) => projectResetCredits(lane, span.startMs, span.endMs, now).length > 0
  );

  const legend = [
    { label: t('quota_management.windows_legend_current'), swatch: WINDOW_STATES.live },
    { label: t('quota_management.windows_legend_upcoming'), swatch: WINDOW_STATES.next },
    { label: t('quota_management.windows_legend_elapsed'), swatch: WINDOW_STATES.past },
  ];

  return (
    <Card aria-label={windowsTitle} className="min-w-0">
      <CardContent className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center">
          <h3 className="text-base tabular-nums">
            {formatDay(span.startMs)} – {formatDay(span.endMs - 1)}
          </h3>
          {lanes.length > 0 && <InfoTip content={chartNote} label={windowsTitle} />}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setOffset((value) => value - 1)}
              aria-label={t('quota_management.windows_prev')}
            >
              <IconChevronLeft />
            </Button>
            <Button
              variant="ghost"
              className="tabular-nums"
              onClick={() => setOffset(0)}
              disabled={offset === 0}
              aria-label={todayLabel}
              title={offset === 0 ? undefined : todayLabel}
            >
              {navigationLabel}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setOffset((value) => value + 1)}
              aria-label={t('quota_management.windows_next')}
            >
              <IconChevronLeft className="rotate-180" />
            </Button>
          </div>
          <SegmentedControl
            aria-label={windowsTitle}
            value={mode}
            onValueChange={(value) => {
              setMode(value);
              setOffset(0); // spans differ in size; an old offset means nothing
            }}
            options={(['weekly', 'session'] as const).map((value) => ({
              value,
              label: t(`quota_management.windows_mode_${value}`),
            }))}
          />
        </div>
      </CardContent>

      <CardContent
        className="overflow-x-auto"
        style={
          {
            '--timeline-columns': cells
              .map((cell) => `minmax(0, ${cell.durationMs / HOUR_MS}fr)`)
              .join(' '),
          } as CSSProperties
        }
      >
        {lanes.length === 0 ? (
          <p className="py-6 text-fg-3" role="status">
            {t('quota_management.windows_empty_session')}
          </p>
        ) : (
          <>
            <div className={LANE_GRID}>
              <div />
              <div className="grid grid-cols-(--timeline-columns) pb-2 text-2xs tabular-nums">
                {cells.map((cell) => (
                  <div
                    key={cell.at}
                    data-today={cell.isToday ? 1 : 0}
                    className="flex min-w-0 flex-col items-center whitespace-nowrap text-fg-3 data-[today=1]:font-semibold data-[today=1]:text-fg-1"
                  >
                    <span className="min-h-3.5">{cell.isDayStart ? cell.weekday : ''}</span>
                    <span>{cell.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {lanes.map((lane) => (
              <Lane
                key={lane.name}
                lane={lane}
                span={span}
                now={now}
                mode={mode}
                nowPercent={nowPercent}
              />
            ))}
          </>
        )}
      </CardContent>

      {lanes.length > 0 && (
        <CardFooter className="flex-wrap">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-3">
            {legend.map(({ label, swatch }) => (
              <li key={label} className="flex items-center gap-1.5">
                <span className={cn('h-2.5 w-5 rounded-xs', swatch)} />
                {label}
              </li>
            ))}
            {hasResetCredits && (
              <li className="flex items-center gap-1.5">
                <span className="h-3.5 w-0.75 rounded-xs bg-warn" />
                {t('quota_management.windows_legend_reset_credit')}
              </li>
            )}
          </ul>
        </CardFooter>
      )}
    </Card>
  );
}

interface LaneProps {
  lane: TimelineLane;
  span: { startMs: number; endMs: number; days: number };
  now: number;
  mode: TimelineMode;
  nowPercent: number | null;
}

function Lane({ lane, span, now, mode, nowPercent }: LaneProps) {
  const { t, i18n } = useTranslation();

  const windows = useMemo(
    () => projectLane(lane, span.startMs, span.endMs, now, mode),
    [lane, span, now, mode]
  );
  const resetCredits = useMemo(
    () => projectResetCredits(lane, span.startMs, span.endMs, now),
    [lane, span, now]
  );

  const accountName = lane.accountName ?? lane.displayName;

  // Sub-day windows are labelled in hours — rounding 5h to days gives "0d".
  const periodLabel =
    mode === 'session'
      ? '5h'
      : !lane.periodHours
        ? ''
        : lane.periodHours < 24
          ? `${Math.round(lane.periodHours)}h`
          : `${Math.round(lane.periodHours / 24)}d`;

  // One stop for the Tab key per lane; the arrow keys go through its bars and ticks.
  const entryIndex = Math.max(
    0,
    windows.findIndex((window) => window.state === 'live')
  );
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const marks = [...event.currentTarget.querySelectorAll<HTMLElement>('button')].sort(
      (a, b) => a.offsetLeft - b.offsetLeft
    );
    marks[marks.findIndex((mark) => mark === document.activeElement) + step]?.focus();
  };

  return (
    <div className={cn(LANE_GRID, 'border-t border-line')}>
      <div className="flex min-w-0 flex-col justify-center gap-0.5 py-2 pr-3">
        <div className="flex min-w-0 items-center gap-2">
          <ProviderLogo provider={lane.provider} className="size-4" />
          <span className="truncate font-medium text-fg-1" title={accountName}>
            {quotaAccountName(accountName, lane.provider)}
          </span>
          {periodLabel && <span className="shrink-0 text-xs text-fg-3">{periodLabel}</span>}
        </div>
        {lane.groupName && (
          <span className="text-xs wrap-anywhere text-fg-3" title={lane.groupName}>
            {lane.groupName}
          </span>
        )}
      </div>

      <div
        role="group"
        aria-label={[accountName, lane.groupName].filter(Boolean).join(' · ')}
        className="relative flex min-h-11 items-center"
        onKeyDown={onKeyDown}
      >
        {nowPercent !== null && (
          <span
            className="pointer-events-none absolute inset-y-0 z-20 w-px bg-line-3"
            style={{ left: `${nowPercent}%` }}
          />
        )}

        {windows.length === 0 ? (
          <span className="pl-2.5 text-xs text-fg-3">{t('quota_management.windows_idle')}</span>
        ) : (
          windows.map((window, index) => {
            // A label needs room to read; below that the bar speaks for itself
            // and the detail lives in the tooltip.
            const showLabel = window.widthPercent > (mode === 'session' ? 4.5 : 9);
            const endText =
              mode === 'session' ? formatTime(window.endMs) : formatInstant(window.endMs);
            const period = `${formatInstant(window.startMs)} → ${formatInstant(window.endMs)}`;
            const detail =
              window.remaining === null
                ? period
                : t('quota_management.history_hover', { time: period, value: window.remaining });

            return (
              <Tooltip key={window.startMs} content={detail} delay={0}>
                <button
                  type="button"
                  aria-label={detail}
                  tabIndex={index === entryIndex ? 0 : -1}
                  className={cn(
                    'absolute z-10 flex h-6 cursor-default items-center overflow-hidden rounded-xs text-xs whitespace-nowrap focus-visible:-outline-offset-2',
                    WINDOW_STATES[window.state]
                  )}
                  // Two pixels keep neighbouring windows apart.
                  style={{
                    left: `${window.leftPercent}%`,
                    width: `calc(${window.widthPercent}% - 2px)`,
                  }}
                >
                  {/* Only the API-reported current window has meaningful usage;
                      projected windows intentionally have no fill. */}
                  {window.usedFillPercent !== null && window.usedFillPercent > 0 && (
                    <span
                      className="absolute inset-y-0 left-0 bg-brand-a28"
                      style={{ width: `${window.usedFillPercent}%` }}
                    />
                  )}
                  {showLabel && (
                    <span className="relative truncate px-2 tabular-nums">
                      {/* A 5-hour bar has room for one of the two. */}
                      {window.remaining === null
                        ? endText
                        : mode === 'session'
                          ? `${window.remaining}%`
                          : `${window.remaining}% · ${endText}`}
                    </span>
                  )}
                </button>
              </Tooltip>
            );
          })
        )}

        {resetCredits.map((credit, index) => {
          const lines = [
            t('quota_management.windows_reset_credit'),
            credit.grantedAtMs !== null &&
              `${t('quota_management.windows_credit_granted')}: ${formatInstant(credit.grantedAtMs)}`,
            `${t('quota_management.windows_credit_expires')}: ${formatInstant(credit.expiresAtMs)}`,
            formatRelativeInstant(credit.expiresAtMs, now, i18n.resolvedLanguage),
          ].filter((line): line is string => Boolean(line));

          return (
            <Tooltip
              key={credit.id || `${credit.expiresAtMs}-${index}`}
              content={lines.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
              delay={0}
            >
              <button
                type="button"
                aria-label={lines.join(', ')}
                tabIndex={windows.length === 0 && index === 0 ? 0 : -1}
                // A manual reset is lost when it expires, so its date is a warning.
                className="absolute inset-y-1 z-20 w-0.75 cursor-default rounded-xs bg-warn after:absolute after:inset-y-0 after:-inset-x-2"
                style={{ left: `${credit.leftPercent}%` }}
              />
            </Tooltip>
          );
        })}
      </div>
    </div>
  );
}
