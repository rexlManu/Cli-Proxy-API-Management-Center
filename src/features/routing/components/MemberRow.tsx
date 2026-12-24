import { ProviderArtwork } from '@/components/common/ProviderArtwork';
import type { DragEvent, KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { IconGripVertical, IconLock } from '@/components/ui/icons';
import { PROVIDER_LOGOS } from '@/features/providers/brandLogos';
import type { ProviderBrand } from '@/features/providers/types';
import { getAuthFileIcon, getTypeLabel } from '@/features/authFiles/constants';
import { ActionMenu, type ActionMenuItem } from '@/features/logs/components/ActionMenu';
import type { ResolvedTheme } from '@/types';
import type { RouteMember, RoutingMember, RoutingStrategy } from '@/types/routing';
import { formatRoutingDuration } from '../format';
import styles from './MemberRow.module.scss';

const FAMILY_BRANDS: Record<string, ProviderBrand> = {
  gemini: 'gemini',
  interactions: 'interactions',
  codex: 'codex',
  meta: 'meta',
  xai: 'xai',
  claude: 'claude',
  vertex: 'vertex',
  'openai-compatibility': 'openaiCompatibility',
};

function memberIcon(member: RoutingMember, theme: ResolvedTheme): string | null {
  if (member.kind === 'credential') return getAuthFileIcon(member.family, theme);
  const logo = PROVIDER_LOGOS[FAMILY_BRANDS[member.family]];
  if (!logo) return null;
  return theme === 'dark' && logo.darkSrc ? logo.darkSrc : logo.src;
}

export interface MemberRowProps {
  member: RoutingMember;
  route: RouteMember | undefined;
  /** False when every member of the tier takes the same share. */
  showShare: boolean;
  strategy: RoutingStrategy;
  weights: readonly (number | null)[];
  cooldownSeconds: number;
  theme: ResolvedTheme;
  canMoveUp: boolean;
  canMoveDown: boolean;
  dragging: boolean;
  onDragStart: (key: string) => void;
  onDragEnd: () => void;
  onStep: (key: string, direction: 'up' | 'down') => void;
  onEditWeights: (key: string) => void;
}

/** One account or key: who it is, what stops it, what share it takes. */
export function MemberRow({
  member,
  route,
  showShare,
  strategy,
  weights,
  cooldownSeconds,
  theme,
  canMoveUp,
  canMoveDown,
  dragging,
  onDragStart,
  onDragEnd,
  onStep,
  onEditWeights,
}: MemberRowProps) {
  const { t } = useTranslation();
  const icon = memberIcon(member, theme);
  const state = route?.state;

  const handleHandleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowUp' && canMoveUp) {
      event.preventDefault();
      onStep(member.key, 'up');
    } else if (event.key === 'ArrowDown' && canMoveDown) {
      event.preventDefault();
      onStep(member.key, 'down');
    }
  };

  const handleDragStart = (event: DragEvent<HTMLDivElement>) => {
    if (member.locked) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', member.key);
    onDragStart(member.key);
  };

  const provider = getTypeLabel(t, member.family);
  const kindLabel =
    member.kind === 'credential'
      ? `${provider} · ${t('routing.kind_oauth')}`
      : member.kind === 'compat'
        ? t('routing.kind_compat_keys', { count: member.keyCount })
        : `${provider} · ${t('routing.kind_api_key')}`;

  // Cooldown and availability are runtime state CPA exposes only for credentials. That an enabled
  // API key has none is in its title: repeating it on every row is only noise.
  const showNoRuntimeState = member.kind !== 'credential' && !member.disabled;

  let note: string | null = null;
  if (state === 'disabled') note = t('routing.state_disabled');
  else if (state === 'cooling') {
    note = t('routing.state_cooling', { time: formatRoutingDuration(t, cooldownSeconds) });
  } else if (state === 'blocked') note = t('routing.state_blocked');
  else if (state === 'unknown') note = t('routing.state_unknown');
  else if (state === 'excluded') note = t('routing.state_excluded');

  const singleWeight = member.weights.length === 1 ? weights[0] : null;
  const showWeight =
    strategy === 'weighted-round-robin' &&
    singleWeight !== null &&
    singleWeight !== undefined &&
    state !== 'excluded';
  const muted = state === 'disabled' || state === 'ineligible';

  const className = [styles.row, muted ? styles.muted : '', dragging ? styles.dragging : '']
    .filter(Boolean)
    .join(' ');

  const menuItems: ActionMenuItem[] = member.locked
    ? [{ note: t('routing.locked') }]
    : [
        {
          label: t('routing.move_up'),
          disabled: !canMoveUp,
          onSelect: () => onStep(member.key, 'up'),
        },
        {
          label: t('routing.move_down'),
          disabled: !canMoveDown,
          onSelect: () => onStep(member.key, 'down'),
        },
        ...(member.weights.length > 0
          ? [{ label: t('routing.edit_weight'), onSelect: () => onEditWeights(member.key) }]
          : []),
      ];

  const tooltip = [
    member.name,
    member.detail,
    state === 'ineligible' ? t('routing.state_ineligible') : '',
    showNoRuntimeState ? t('routing.no_runtime_state') : '',
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <div
      className={className}
      draggable={!member.locked}
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      title={tooltip}
      data-member-key={member.key}
      data-state={state}
    >
      {member.locked ? (
        <span
          className={styles.lock}
          role="img"
          aria-label={t('routing.locked')}
          title={t('routing.locked')}
        >
          <IconLock size={14} />
        </span>
      ) : (
        <button
          type="button"
          className={styles.handle}
          aria-label={t('routing.drag_handle', { name: member.name })}
          onKeyDown={handleHandleKeyDown}
        >
          <IconGripVertical size={16} />
        </button>
      )}

      <span className={styles.icon} aria-hidden="true">
        <ProviderArtwork
          provider={member.kind === 'credential' ? member.family : undefined}
          src={icon}
        >
          <span>{member.name.charAt(0).toUpperCase()}</span>
        </ProviderArtwork>
      </span>

      <span className={styles.who}>
        <span className={styles.name}>{member.name}</span>
        <span className={styles.kind}>
          {kindLabel}
          {showWeight ? ` · ${t('routing.weight_badge', { weight: singleWeight })}` : null}
        </span>
      </span>
      {note ? (
        <span className={state === 'cooling' || state === 'blocked' ? styles.warning : styles.note}>
          {note}
        </span>
      ) : null}
      {showShare && route?.share != null ? (
        <span className={styles.share}>{t('routing.share', { share: route.share })}</span>
      ) : null}

      <ActionMenu
        label={t('routing.member_actions', { name: member.name })}
        items={menuItems}
        className={styles.menu}
      />
    </div>
  );
}
