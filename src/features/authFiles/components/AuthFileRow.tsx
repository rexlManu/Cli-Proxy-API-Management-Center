import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { ProviderArtwork } from '@/components/common/ProviderArtwork';
import { Button } from '@/components/ui/Button';
import { SelectionCheckbox } from '@/components/ui/SelectionCheckbox';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import {
  getAuthFileIcon,
  getAuthFileStatusMessage,
  getThemeSurfaceIconBackground,
  getTypeLabel,
  hasAuthFileStatusWarning,
  isProblemAuthFile,
  isRuntimeOnlyAuthFile,
  isThemeSurfaceIconProvider,
  normalizeProviderKey,
  supportsAuthFileManualRefresh,
  type ResolvedTheme,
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
import { ActionMenu, type ActionMenuItem } from './ActionMenu';
import styles from './AuthFileRow.module.scss';

export type AuthFileRowProps = {
  file: AuthFileItem;
  rowKey: string;
  selected: boolean;
  resolvedTheme: ResolvedTheme;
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

export function AuthFileRow(props: AuthFileRowProps) {
  const { t } = useTranslation();
  const { file, resolvedTheme, disableControls, busy, selected } = props;

  const runtimeOnly = isRuntimeOnlyAuthFile(file);
  const provider = normalizeProviderKey(String(file.type ?? file.provider ?? 'unknown'));
  const typeLabel = getTypeLabel(t, provider);
  const identity = deriveAuthFileIdentity(file);
  const name = identity.primary || file.name;
  const note = typeof file.note === 'string' ? file.note.trim() : '';
  const needsSignIn = needsRecoverySignIn(file.recovery);
  const locked = disableControls || busy;
  const quota = useAccountQuota(file, props.recordedQuota);

  const items: ActionMenuItem[] = [];
  if (!runtimeOnly) {
    items.push({
      key: 'details',
      label: t('auth_files.details_button'),
      onSelect: () => props.onOpen(file),
      disabled: locked,
    });
  }
  if (!runtimeOnly || provider === 'aistudio') {
    items.push({
      key: 'models',
      label: t('auth_files.models_button'),
      onSelect: () => props.onShowModels(file),
      disabled: disableControls,
    });
  }
  if (!runtimeOnly) {
    if (supportsAuthFileManualRefresh(provider)) {
      items.push({
        key: 'refresh',
        label: t('auth_files.manual_refresh_button'),
        onSelect: () => props.onManualRefresh(file),
        disabled: locked || file.disabled,
      });
    }
    if (supportsSiwcBinding(file)) {
      items.push({
        key: 'siwc',
        label: t('siwc.bind'),
        onSelect: () => props.onBindSiwc(file),
        disabled: disableControls,
      });
    }
    items.push(
      {
        key: 'download',
        label: t('auth_files.download_button'),
        onSelect: () => props.onDownload(file.name),
        disabled: disableControls,
      },
      {
        key: 'select',
        label: t(selected ? 'auth_files.batch_deselect' : 'auth_files.select_button'),
        onSelect: () => props.onToggleSelect(file.name),
      },
      {
        key: 'delete',
        label: t('auth_files.delete_button'),
        onSelect: () => props.onDelete(file.name),
        disabled: locked,
        danger: true,
        separated: true,
      }
    );
  }

  return (
    <li
      className={styles.row}
      data-row-key={props.rowKey}
      data-off={file.disabled === true || undefined}
      data-selected={selected || undefined}
    >
      <span className={styles.lead}>
        <span
          className={styles.logo}
          style={
            isThemeSurfaceIconProvider(provider)
              ? { background: getThemeSurfaceIconBackground(resolvedTheme) }
              : undefined
          }
        >
          <ProviderArtwork provider={provider} src={getAuthFileIcon(provider, resolvedTheme)}>
            <span className={styles.logoFallback}>{typeLabel.slice(0, 1).toUpperCase()}</span>
          </ProviderArtwork>
        </span>
        {!runtimeOnly && (
          <SelectionCheckbox
            checked={selected}
            onChange={() => props.onToggleSelect(file.name)}
            className={styles.check}
            ariaLabel={t('auth_files.card_select', { name: file.name })}
          />
        )}
      </span>

      <div className={styles.main}>
        <h3 className={styles.name} title={identity.fullName}>
          {runtimeOnly ? (
            name
          ) : (
            <button type="button" onClick={() => props.onOpen(file)} disabled={locked}>
              {name}
            </button>
          )}
        </h3>
        <p className={styles.sub}>
          <span>{typeLabel}</span>
          {runtimeOnly && <span>{t('auth_files.type_virtual')}</span>}
          {props.showFileName && identity.secondary && <span>{identity.secondary}</span>}
          {note && <span title={note}>{note}</span>}
          <AccountHealth file={file} />
          {quota && isLow(quota) && quota.resetAtMs !== null && !file.disabled && (
            <QuotaReset atMs={quota.resetAtMs} />
          )}
        </p>
      </div>

      {needsSignIn ? (
        <Button
          variant="secondary"
          size="sm"
          className={styles.signIn}
          disabled={disableControls || !props.onRecovery}
          onClick={() => props.onRecovery?.(file)}
          aria-haspopup="dialog"
        >
          {t('recovery.sign_in')}
        </Button>
      ) : (
        quota && (
          <QuotaMeter
            remaining={quota.remaining}
            tone={isLow(quota) ? 'low' : quota.remaining < 35 ? 'medium' : undefined}
          />
        )
      )}

      {!runtimeOnly && (
        <span className={styles.toggle}>
          <ToggleSwitch
            ariaLabel={t('auth_files.card_toggle', { name })}
            checked={!file.disabled}
            disabled={locked}
            onChange={(value) => props.onToggleStatus(file, value)}
          />
        </span>
      )}
      {items.length > 0 && (
        <ActionMenu
          className={styles.menu}
          label={t('auth_files.row_actions', { name })}
          items={items}
          busy={busy}
        />
      )}
    </li>
  );
}

/** Says what is wrong, or nothing: a healthy account needs no label. */
function AccountHealth({ file }: { file: AuthFileItem }) {
  const { t } = useTranslation();
  const message = getAuthFileStatusMessage(file);

  if (needsRecoverySignIn(file.recovery)) {
    return (
      <span className={styles.problem} title={message || undefined}>
        {recoverySignInLabel(t, file.recovery)}
      </span>
    );
  }
  if (hasAuthFileStatusWarning(file)) {
    return (
      <span className={styles.problem} title={message}>
        {message}
      </span>
    );
  }
  if (file.cooldownSnapshot?.records?.length) {
    return <CooldownNote snapshot={file.cooldownSnapshot} />;
  }
  return isProblemAuthFile(file) ? (
    <span className={styles.problem}>{t('auth_files.status_unavailable')}</span>
  ) : null;
}

function CooldownNote({ snapshot }: { snapshot: AuthFileCooldownSnapshot }) {
  const { t } = useTranslation();
  const now = useSyncExternalStore(
    cooldownClock.subscribe,
    cooldownClock.getSnapshot,
    cooldownClock.getSnapshot
  );
  const summary = summarizeCooldowns(snapshot, now);
  return (
    <span className={styles.waiting}>
      {summary.earliestSeconds === 0
        ? t('auth_files.cooldown_elapsed')
        : `${cooldownScopeLabel(t, summary)}, ${formatCooldownDuration(t, summary.earliestSeconds)}`}
    </span>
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

const isLow = (quota: AccountQuota) => quota.remaining < 15;

function QuotaMeter({ remaining, tone }: { remaining: number; tone?: 'low' | 'medium' }) {
  const { t } = useTranslation();
  return (
    <div className={styles.quota} data-tone={tone}>
      <span className={styles.quotaTrack} aria-hidden="true">
        <span className={styles.quotaFill} style={{ transform: `scaleX(${remaining / 100})` }} />
      </span>
      <span className={styles.quotaValue}>{t('auth_files.quota_left', { value: remaining })}</span>
    </div>
  );
}

/** Only an account that is almost empty says when it is full again. */
function QuotaReset({ atMs }: { atMs: number }) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  if (atMs <= now) return null;
  const time = formatRelativeInstant(atMs, now, i18n.resolvedLanguage);
  return <span>{t('auth_files.quota_resets', { time })}</span>;
}
