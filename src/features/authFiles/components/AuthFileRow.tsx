import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Progress } from '@/components/ayane/progress';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { ActionMenu, type ActionMenuItem } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/Button';
import { SelectionCheckbox } from '@/components/ui/SelectionCheckbox';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import {
  getAuthFileStatusMessage,
  getTypeLabel,
  hasAuthFileStatusWarning,
  isProblemAuthFile,
  isRuntimeOnlyAuthFile,
  normalizeProviderKey,
  supportsAuthFileManualRefresh,
} from '@/features/authFiles/constants';
import {
  cooldownClock,
  cooldownScopeLabel,
  formatCooldownDuration,
  summarizeCooldowns,
} from '@/features/authFiles/cooldowns';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { resolveAuthFileQuotaType } from '@/features/authFiles/logic';
import { supportsSiwcBinding } from '@/features/oauth/siwcBinding';
import { QUOTA_ADAPTERS } from '@/features/quota/providers';
import type { QuotaStore } from '@/features/quota/providers/types';
import { useNow } from '@/hooks/useNow';
import { useQuotaStore } from '@/stores';
import type { AuthFileItem } from '@/types';
import type { AuthFileCooldownSnapshot } from '@/types/authFile';
import { getQuotaCacheKey } from '@/utils/quota/identity';
import { formatRelativeInstant } from '@/utils/quota/relativeTime';
import { readAccountQuota, type AccountQuota } from '../accountQuota';
import { needsRecoverySignIn, recoverySignInLabel } from '../recoveryValue';
import { readUpstreamError } from '@/utils/upstreamError';

export type AuthFileRowProps = {
  file: AuthFileItem;
  selected: boolean;
  disableControls: boolean;
  /** A status change, refresh or delete of this account is running. */
  busy: boolean;
  /** Names the file too, when another account shares the provider and the name. */
  showFileName: boolean;
  /** Quota recorded by the proxy, used until a quota was loaded in this session. */
  recordedQuota?: AccountQuota;
  onOpen: (file: AuthFileItem) => void;
  onRecovery?: (file: AuthFileItem) => void;
  onShowModels: (file: AuthFileItem) => void;
  onDownload: (name: string) => void;
  onManualRefresh: (file: AuthFileItem) => void;
  onBindSiwc: (file: AuthFileItem) => void;
  onDelete: (name: string) => void;
  onToggleStatus: (file: AuthFileItem, enabled: boolean) => void;
  onToggleSelect: (name: string) => void;
};

/**
 * One account: who it is, then its state (sign in again, or the quota left), then the switch
 * and the menu. The name button covers the whole row, so the other controls sit above it.
 */
export function AuthFileRow(props: AuthFileRowProps) {
  const { t } = useTranslation();
  const { file, disableControls, busy, selected } = props;

  const runtimeOnly = isRuntimeOnlyAuthFile(file);
  const provider = normalizeProviderKey(String(file.type ?? file.provider ?? 'unknown'));
  const identity = deriveAuthFileIdentity(file);
  const name = identity.primary || file.name;
  const off = file.disabled === true;
  const note = typeof file.note === 'string' ? file.note.trim() : '';
  const needsSignIn = needsRecoverySignIn(file.recovery);
  const locked = disableControls || busy;
  const quota = useAccountQuota(file, props.recordedQuota);
  const details = [
    getTypeLabel(t, provider),
    runtimeOnly ? t('auth_files.type_virtual') : '',
    props.showFileName ? identity.secondary : '',
    note,
  ]
    .filter(Boolean)
    .join(' · ');

  const items: ActionMenuItem[] = [];
  if (!runtimeOnly) {
    items.push({
      label: t('auth_files.details_button'),
      onSelect: () => props.onOpen(file),
      disabled: locked,
    });
  }
  if (!runtimeOnly || provider === 'aistudio') {
    items.push({
      label: t('auth_files.models_button'),
      onSelect: () => props.onShowModels(file),
      disabled: disableControls,
    });
  }
  if (!runtimeOnly) {
    if (supportsAuthFileManualRefresh(provider)) {
      items.push({
        label: t('auth_files.manual_refresh_button'),
        onSelect: () => props.onManualRefresh(file),
        disabled: locked || off,
      });
    }
    if (supportsSiwcBinding(file)) {
      items.push({
        label: t('siwc.bind'),
        onSelect: () => props.onBindSiwc(file),
        disabled: disableControls,
      });
    }
    items.push(
      {
        label: t('auth_files.download_button'),
        onSelect: () => props.onDownload(file.name),
        disabled: disableControls,
      },
      {
        label: t(selected ? 'auth_files.batch_deselect' : 'auth_files.select_button'),
        onSelect: () => props.onToggleSelect(file.name),
      },
      {
        label: t('auth_files.delete_button'),
        onSelect: () => props.onDelete(file.name),
        disabled: locked,
        danger: true,
        separated: true,
      }
    );
  }

  return (
    <div
      role="listitem"
      data-off={off || undefined}
      data-selected={selected || undefined}
      className="group/account ay-wash grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-2 px-4 py-2 data-selected:bg-surface-2 md:grid-cols-[auto_minmax(0,1.1fr)_minmax(0,1fr)_auto_auto]"
    >
      <span className="flex items-center gap-3">
        {/* On phones it joins once something is selected, through the menu. */}
        <span className="relative z-1 flex w-4 max-md:group-not-data-selecting/accounts:hidden">
          {runtimeOnly ? null : (
            <SelectionCheckbox
              checked={selected}
              onChange={() => props.onToggleSelect(file.name)}
              ariaLabel={t('auth_files.card_select', { name: file.name })}
            />
          )}
        </span>
        <ProviderLogo provider={provider} className="size-6 group-data-off/account:opacity-50" />
      </span>

      <div className="flex min-w-0 flex-col md:pr-3">
        <h3
          className="flex min-w-0 text-sm group-data-off/account:text-fg-3"
          title={identity.fullName}
        >
          {runtimeOnly ? (
            <span className="truncate">{name}</span>
          ) : (
            <button
              type="button"
              onClick={() => props.onOpen(file)}
              disabled={locked}
              className="min-w-0 truncate text-left outline-none after:absolute after:inset-0 focus-visible:after:shadow-focus-inset disabled:cursor-default"
            >
              {name}
            </button>
          )}
        </h3>
        <p className="truncate text-xs text-fg-3">{details}</p>
      </div>

      <div className="flex min-w-0 flex-col gap-1.5 empty:hidden max-md:order-last max-md:col-span-full md:col-start-3">
        {needsSignIn ? (
          <div className="flex min-w-0 items-center justify-between gap-3">
            <State tone="negative">{recoverySignInLabel(t, file.recovery)}</State>
            <Button
              variant="secondary"
              size="sm"
              className="relative z-1"
              disabled={disableControls || !props.onRecovery}
              onClick={() => props.onRecovery?.(file)}
              aria-haspopup="dialog"
            >
              {t('recovery.sign_in')}
            </Button>
          </div>
        ) : (
          <>
            <AccountState file={file} />
            {quota ? <QuotaLeft quota={quota} off={off} /> : null}
          </>
        )}
      </div>

      <span className="relative z-1 flex w-7 justify-center md:col-start-4 md:ml-2">
        {runtimeOnly ? null : (
          <ToggleSwitch
            ariaLabel={t('auth_files.card_toggle', { name })}
            checked={!off}
            disabled={locked}
            onChange={(value) => props.onToggleStatus(file, value)}
          />
        )}
      </span>
      <span className="relative z-1 flex min-w-7.5 md:col-start-5">
        {items.length > 0 ? (
          <ActionMenu label={t('auth_files.row_actions', { name })} items={items} busy={busy} />
        ) : null}
      </span>
    </div>
  );
}

/** A dot and a short text. Quiet on an account that is switched off anyway. */
function State({ tone, children }: { tone: 'negative' | 'warn'; children: string }) {
  return (
    <span
      data-tone={tone}
      className="flex min-w-0 items-baseline gap-2 text-xs font-medium text-negative tabular-nums group-data-off/account:text-fg-3 data-[tone=warn]:text-warn"
    >
      <span
        aria-hidden="true"
        className="size-1.5 shrink-0 -translate-y-px rounded-full bg-current"
      />
      <span className="line-clamp-2 min-w-0 wrap-anywhere">{children}</span>
    </span>
  );
}

/** Says what is wrong, or nothing: a healthy account needs no label. */
function AccountState({ file }: { file: AuthFileItem }) {
  const { t } = useTranslation();
  if (hasAuthFileStatusWarning(file)) {
    return <State tone="negative">{readUpstreamError(getAuthFileStatusMessage(file))}</State>;
  }
  if (file.cooldownSnapshot?.records?.length) {
    return <CooldownState snapshot={file.cooldownSnapshot} />;
  }
  return isProblemAuthFile(file) ? (
    <State tone="negative">{t('auth_files.status_unavailable')}</State>
  ) : null;
}

function CooldownState({ snapshot }: { snapshot: AuthFileCooldownSnapshot }) {
  const { t } = useTranslation();
  const now = useSyncExternalStore(
    cooldownClock.subscribe,
    cooldownClock.getSnapshot,
    cooldownClock.getSnapshot
  );
  const summary = summarizeCooldowns(snapshot, now);
  return (
    <State tone="warn">
      {summary.earliestSeconds === 0
        ? t('auth_files.cooldown_elapsed')
        : `${cooldownScopeLabel(t, summary)}, ${formatCooldownDuration(t, summary.earliestSeconds)}`}
    </State>
  );
}

/** What this session loaded, or else what the proxy recorded. */
function useAccountQuota(file: AuthFileItem, recorded?: AccountQuota): AccountQuota | undefined {
  const type = resolveAuthFileQuotaType(file, 'all');
  const loaded = useQuotaStore((state) =>
    type
      ? QUOTA_ADAPTERS[type].storeSelector(state as unknown as QuotaStore)[getQuotaCacheKey(file)]
      : undefined
  );
  return readAccountQuota(type, loaded) ?? recorded;
}

/** Percent left below which an account needs attention. */
const LOW_QUOTA = 15;

function QuotaLeft({ quota, off }: { quota: AccountQuota; off: boolean }) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const low = quota.remaining < LOW_QUOTA && !off;
  const left = t('auth_files.quota_left', { value: quota.remaining });
  return (
    <Progress
      value={quota.remaining}
      tone={low ? 'negative' : 'neutral'}
      aria-label={t('nav.quota_management')}
      getAriaValueText={() => left}
    >
      <span
        data-low={low || undefined}
        className="text-xs font-medium text-fg-1 tabular-nums group-data-off/account:text-fg-3 data-low:text-negative"
      >
        {left}
      </span>
      {quota.resetAtMs !== null && quota.resetAtMs > now && !off ? (
        <span className="ml-auto min-w-0 truncate text-xs text-fg-3">
          {t('auth_files.quota_resets', {
            time: formatRelativeInstant(quota.resetAtMs, now, i18n.resolvedLanguage),
          })}
        </span>
      ) : null}
    </Progress>
  );
}
