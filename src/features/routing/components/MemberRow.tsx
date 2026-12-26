import { ProviderArtwork } from '@/components/common/ProviderArtwork';
import type { DragEvent, KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { IconGripVertical, IconLock } from '@/components/ui/icons';
import { PROVIDER_LOGOS } from '@/features/providers/brandLogos';
import type { ProviderBrand } from '@/features/providers/types';
import { getTypeLabel } from '@/features/authFiles/constants';
import { ActionMenu, type ActionMenuItem } from '@/components/ui/ActionMenu';
import type { ResolvedTheme } from '@/types';
import type { RouteMember, RoutingMember, RoutingStrategy } from '@/types/routing';
import { formatRoutingDuration } from '../format';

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

/** The logo of an API key's provider; accounts use `ProviderLogo`. */
function keyLogo(family: string, theme: ResolvedTheme): string | null {
  const logo = PROVIDER_LOGOS[FAMILY_BRANDS[family]];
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
      className={cn(
        'group/row flex min-h-12 items-center gap-3 px-4 py-1 transition-opacity duration-(--t-base) ease-ui motion-reduce:transition-none max-md:min-h-15',
        !member.locked && 'cursor-grab active:cursor-grabbing',
        dragging && 'opacity-40'
      )}
      draggable={!member.locked}
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      title={tooltip}
      data-member-key={member.key}
      data-state={state}
    >
      {/* Touch cannot start a native drag, so phones drop the handle and use the menu. */}
      {member.locked ? (
        <span
          className="grid h-9 w-6 shrink-0 place-items-center text-fg-3 max-md:hidden"
          role="img"
          aria-label={t('routing.locked')}
          title={t('routing.locked')}
        >
          <IconLock size={14} />
        </span>
      ) : (
        <button
          type="button"
          className="grid h-9 w-6 shrink-0 cursor-grab active:cursor-grabbing place-items-center rounded-xs text-fg-3 group-hover/row:text-fg-1 focus-visible:text-fg-1 focus-visible:outline-2 focus-visible:outline-focus max-md:hidden"
          aria-label={t('routing.drag_handle', { name: member.name })}
          onKeyDown={handleHandleKeyDown}
        >
          <IconGripVertical size={16} />
        </button>
      )}

      {/* The text stays readable; the logo and the state word carry "not in use". */}
      <span
        className={cn('grid size-6 shrink-0 place-items-center', muted && 'opacity-50')}
        aria-hidden="true"
      >
        {member.kind === 'credential' ? (
          <ProviderLogo provider={member.family} />
        ) : (
          <ProviderArtwork src={keyLogo(member.family, theme)} className="size-5 object-contain">
            <span className="text-xs font-semibold text-fg-2">
              {member.name.charAt(0).toUpperCase()}
            </span>
          </ProviderArtwork>
        )}
      </span>

      <span className="flex min-w-0 flex-1 flex-col md:flex-row md:items-center md:gap-3">
        <span className="flex min-w-0 flex-1 flex-col md:flex-row md:flex-wrap md:items-baseline md:gap-x-2.5">
          <span
            className={cn(
              'max-w-full truncate text-sm font-medium',
              muted ? 'text-fg-3' : 'text-fg-1'
            )}
          >
            {member.name}
          </span>
          <span className="truncate text-xs text-fg-3">
            {kindLabel}
            {showWeight ? ` · ${t('routing.weight_badge', { weight: singleWeight })}` : null}
          </span>
        </span>
        {note ? (
          <span
            className={cn(
              'text-xs whitespace-nowrap',
              state === 'cooling' || state === 'blocked' ? 'text-warn' : 'text-fg-3'
            )}
          >
            {note}
          </span>
        ) : null}
      </span>
      {showShare && route?.share != null ? (
        <span className="min-w-[5ch] shrink-0 text-right text-sm font-medium text-fg-1 tabular-nums">
          {t('routing.share', { share: route.share })}
        </span>
      ) : null}

      <ActionMenu
        label={t('routing.member_actions', { name: member.name })}
        items={menuItems}
        className="shrink-0"
      />
    </div>
  );
}
