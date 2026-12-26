import { Fragment, useRef, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ayane/card';
import type { ResolvedTheme } from '@/types';
import type {
  RoutePreview,
  RouteTierState,
  RoutingDraft,
  RoutingDropTarget,
  RoutingMember,
} from '@/types/routing';
import { activeCooldownSeconds, canStepMember, tierIndexOf } from '../logic';
import { useDragAutoScroll } from '../useDragAutoScroll';
import { useReorderMotion } from '../useReorderMotion';
import { MemberRow } from './MemberRow';

export interface TierListProps {
  members: ReadonlyMap<string, RoutingMember>;
  draft: RoutingDraft;
  preview: RoutePreview;
  priorities: Readonly<Record<string, number>>;
  model: string | null;
  nowMs: number;
  theme: ResolvedTheme;
  onMove: (key: string, target: RoutingDropTarget) => void;
  onStep: (key: string, direction: 'up' | 'down') => void;
  onEditWeights: (key: string) => void;
}

const sameTarget = (left: RoutingDropTarget | null, right: RoutingDropTarget) =>
  left !== null &&
  left.kind === right.kind &&
  (left.kind === 'tier'
    ? left.tierId === (right as { tierId: string }).tierId
    : left.index === (right as { index: number }).index);

const memberKeyOf = (row: HTMLElement) => row.dataset.memberKey;

/** The tiers in the order they are tried. Drag, menu and arrow keys all rearrange them. */
export function TierList({
  members,
  draft,
  preview,
  priorities,
  model,
  nowMs,
  theme,
  onMove,
  onStep,
  onEditWeights,
}: TierListProps) {
  const { t } = useTranslation();
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [hover, setHover] = useState<RoutingDropTarget | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const tiers = draft.tiers;
  useDragAutoScroll(dragKey !== null, listRef);
  useReorderMotion(
    listRef,
    '[data-member-key]',
    memberKeyOf,
    tiers.map((tier) => tier.memberKeys.join()).join('|')
  );
  const routeByTier = new Map(preview.tiers.map((tier) => [tier.tierId, tier]));

  const isValidTarget = (target: RoutingDropTarget): boolean => {
    if (!dragKey) return false;
    const from = tierIndexOf(tiers, dragKey);
    if (from < 0) return false;
    if (target.kind === 'tier') return tiers[from].id !== target.tierId;
    const alone = tiers[from].memberKeys.length === 1;
    return !(alone && (target.index === from || target.index === from + 1));
  };

  const dropHandlers = (target: RoutingDropTarget) => ({
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (!isValidTarget(target)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (!sameTarget(hover, target)) setHover(target);
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
      if (sameTarget(hover, target)) setHover(null);
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      if (dragKey && isValidTarget(target)) onMove(dragKey, target);
      setDragKey(null);
      setHover(null);
    },
  });

  const endDrag = () => {
    setDragKey(null);
    setHover(null);
  };

  /** The order already says who serves and who waits; only what departs from it needs words. */
  const tierNote = (state: RouteTierState | undefined, index: number): string | null => {
    switch (state) {
      case 'active':
        return index > 0 || model ? t('routing.tier_state_active') : null;
      case 'standby':
        return null;
      case 'cooling':
        return t('routing.tier_state_cooling');
      case 'unknown':
        return t('routing.tier_state_unknown');
      default:
        return model ? t('routing.tier_state_skipped_model') : t('routing.tier_state_skipped');
    }
  };

  // The gap keeps its height while dragging, so no row moves away from under the pointer.
  const renderGap = (index: number) => {
    const target: RoutingDropTarget = { kind: 'gap', index };
    const open = isValidTarget(target);
    const className = cn(
      'grid h-6 place-items-center rounded-sm text-xs font-medium first:h-0',
      open && 'relative z-1 bg-brand-a16 text-brand-hi first:-mt-4 first:h-4',
      sameTarget(hover, target) && 'bg-brand text-on-brand'
    );
    return (
      <li className={className} aria-hidden="true" {...dropHandlers(target)}>
        {open ? t('routing.drop_new_tier') : null}
      </li>
    );
  };

  return (
    <ol ref={listRef} className="flex min-w-0 flex-col" aria-label={t('routing.title')}>
      {tiers.map((tier, index) => {
        const route = routeByTier.get(tier.id);
        const routeMembers = new Map(route?.members.map((member) => [member.key, member]));
        // Equal shares say the same number on every row; only a real split is worth showing.
        const uneven = new Set(route?.members.map((member) => member.share)).size > 1;
        const target: RoutingDropTarget = { kind: 'tier', tierId: tier.id };
        const tierMembers = tier.memberKeys.flatMap((key) => members.get(key) ?? []);
        const priority = priorities[tier.memberKeys[0]] ?? 0;
        const originals = new Set(tierMembers.map((member) => member.priority));
        const original = originals.size === 1 ? [...originals][0] : null;
        const changed = tierMembers.some((member) => priorities[member.key] !== member.priority);
        const label = index === 0 ? t('routing.tier_primary') : t('routing.tier_backup', { index });
        const note = tierNote(route?.state, index);
        return (
          <Fragment key={tier.id}>
            {renderGap(index)}
            <li
              className={cn(
                'min-w-0 rounded-md',
                sameTarget(hover, target) && 'outline-2 -outline-offset-2 outline-brand'
              )}
              data-state={route?.state}
              {...dropHandlers(target)}
            >
              <Card className="gap-0 py-0" lit={index === 0}>
                <CardHeader className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-3">
                  <CardTitle>{label}</CardTitle>
                  {note ? (
                    <span
                      className={cn(
                        'text-xs',
                        route?.state === 'cooling' ? 'text-warn' : 'text-fg-3'
                      )}
                    >
                      {note}
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      'ml-auto text-xs tabular-nums',
                      changed ? 'font-medium text-fg-1' : 'text-fg-3'
                    )}
                  >
                    {changed && original !== null && original !== priority
                      ? t('routing.tier_priority_changed', { from: original, to: priority })
                      : t('routing.tier_priority', { priority })}
                  </span>
                </CardHeader>
                <CardContent className="divide-y divide-line border-t border-line px-0">
                  {tierMembers.map((member) => (
                    <MemberRow
                      key={member.key}
                      member={member}
                      route={routeMembers.get(member.key)}
                      showShare={uneven}
                      strategy={draft.settings.strategy}
                      weights={draft.weights[member.key] ?? []}
                      cooldownSeconds={activeCooldownSeconds(member, model, nowMs)}
                      theme={theme}
                      canMoveUp={!member.locked && canStepMember(tiers, member.key, 'up')}
                      canMoveDown={!member.locked && canStepMember(tiers, member.key, 'down')}
                      dragging={dragKey === member.key}
                      onDragStart={setDragKey}
                      onDragEnd={endDrag}
                      onStep={onStep}
                      onEditWeights={onEditWeights}
                    />
                  ))}
                </CardContent>
              </Card>
            </li>
          </Fragment>
        );
      })}
      {renderGap(tiers.length)}
      <li className="px-4 text-sm text-fg-3">
        {t('routing.exhausted')}:{' '}
        {draft.settings.requestRetry > 0
          ? t('routing.exhausted_retry', { count: draft.settings.requestRetry })
          : t('routing.exhausted_no_retry')}
      </li>
    </ol>
  );
}
