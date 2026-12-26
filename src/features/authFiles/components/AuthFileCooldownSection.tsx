import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Button } from '@/components/ui/Button';
import { IconChevronDown } from '@/components/ui/icons';
import { InfoTip } from '@/components/ui/Tooltip';
import type { AuthFileCooldownSnapshot } from '@/types/authFile';
import { formatDateTimeValue } from '@/utils/format';
import {
  cooldownClock,
  cooldownReasonKey,
  cooldownScopeLabel,
  formatCooldownDuration,
  summarizeCooldowns,
} from '@/features/authFiles/cooldowns';

export type AuthFileCooldownSectionProps = {
  snapshot?: AuthFileCooldownSnapshot;
  resetting?: boolean;
  resetDisabled?: boolean;
  onReset?: () => void;
};

export function AuthFileCooldownSection({
  snapshot,
  resetting = false,
  resetDisabled = false,
  onReset,
}: AuthFileCooldownSectionProps) {
  const { t } = useTranslation();
  if (!snapshot) return null; // Old backend: no claim about cooldown support or health.
  if (snapshot.records === null) {
    return <p className="text-fg-3">{t('auth_files.cooldown_unknown')}</p>;
  }
  if (snapshot.records.length === 0) return null;
  return (
    <CooldownDetails
      snapshot={snapshot}
      resetting={resetting}
      resetDisabled={resetDisabled}
      onReset={onReset}
    />
  );
}

function CooldownDetails({
  snapshot,
  resetting,
  resetDisabled,
  onReset,
}: {
  snapshot: AuthFileCooldownSnapshot;
  resetting: boolean;
  resetDisabled: boolean;
  onReset?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const now = useSyncExternalStore(
    cooldownClock.subscribe,
    cooldownClock.getSnapshot,
    cooldownClock.getSnapshot
  );
  const { rows, modelCount, credentialWide, earliestSeconds } = summarizeCooldowns(snapshot, now);
  const elapsed = earliestSeconds === 0;
  const duration = (seconds: number) => formatCooldownDuration(t, seconds);
  const scopeLabel = cooldownScopeLabel(t, { credentialWide, modelCount });

  return (
    <details
      className="group/cooldown relative ay-row before:absolute before:inset-y-0 before:left-0 before:w-0.75 before:rounded-l-sm before:bg-warn data-elapsed:before:bg-line-3"
      data-elapsed={elapsed || undefined}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-sm py-2 pr-3 pl-5 select-none hover:bg-glint [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
          <span className="font-semibold text-fg-1">
            {elapsed ? t('auth_files.cooldown_elapsed') : scopeLabel}
          </span>
          <span className="text-xs text-fg-3 tabular-nums">
            {elapsed
              ? t('auth_files.cooldown_refresh_hint')
              : t('auth_files.cooldown_earliest', { time: duration(earliestSeconds) })}
          </span>
        </span>
        <IconChevronDown
          size={14}
          className="shrink-0 text-fg-3 group-open/cooldown:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <ul className="divide-y divide-line border-y border-line pl-5">
        {rows.map(({ record, remainingSeconds }, index) => (
          <li
            key={`${record.scope}:${record.modelKey ?? ''}:${index}`}
            className="flex flex-col gap-0.5 py-2.5 pr-3 text-xs text-fg-3"
          >
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span
                className={cn(
                  'min-w-0 wrap-anywhere text-fg-1',
                  record.scope === 'credential' ? 'font-medium' : 'font-mono'
                )}
              >
                {record.scope === 'credential'
                  ? t('auth_files.cooldown_scope_credential')
                  : record.modelKey}
              </span>
              <span className="shrink-0 text-fg-2 tabular-nums">
                {remainingSeconds > 0
                  ? duration(remainingSeconds)
                  : t('auth_files.cooldown_timer_elapsed')}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-3">
              <span>{t(cooldownReasonKey(record.reason))}</span>
              {record.httpStatus !== undefined && (
                <span>{t('auth_files.cooldown_http_status', { status: record.httpStatus })}</span>
              )}
              {record.backoffLevel !== undefined && (
                <span>{t('auth_files.cooldown_backoff', { level: record.backoffLevel })}</span>
              )}
            </div>
            <div className="tabular-nums">
              {t('auth_files.cooldown_deadline')}{' '}
              <time dateTime={record.retryAt}>
                {formatDateTimeValue(record.retryAt, i18n.language)}
              </time>
            </div>
          </li>
        ))}
      </ul>
      {/* 快照时间 + 解读说明（估算、到期不等于可用）收进提示；右侧是清除动作。 */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 pr-3 pl-5">
        <p className="flex items-center text-xs text-fg-3 tabular-nums">
          {snapshot.observedAt && (
            <span>
              {t('auth_files.cooldown_observed')}{' '}
              <time dateTime={snapshot.observedAt}>
                {formatDateTimeValue(snapshot.observedAt, i18n.language)}
              </time>
            </span>
          )}
          <InfoTip
            content={t('auth_files.cooldown_note')}
            label={snapshot.observedAt ? t('auth_files.cooldown_observed') : undefined}
          />
        </p>
        {onReset && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onReset}
            loading={resetting}
            disabled={resetDisabled}
            title={t('auth_files.cooldown_reset_hint')}
          >
            {t('auth_files.cooldown_reset_button')}
          </Button>
        )}
      </div>
    </details>
  );
}
