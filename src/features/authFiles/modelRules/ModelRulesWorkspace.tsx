import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { EmptyState } from '@/components/ayane/empty-state';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ayane/input-group';
import { Skeleton } from '@/components/ayane/skeleton';
import { SegmentedControl } from '@/components/ayane/toggle-group';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { Button } from '@/components/ui/Button';
import { IconChevronLeft, IconPlus } from '@/components/ui/icons';
import { PageHeader } from '@/components/ui/PageHeader';
import { FloatingSaveBar } from '@/features/config/components/FloatingSaveBar';
import { useEdgeSwipeBack } from '@/hooks/useEdgeSwipeBack';
import type { ModelRulesKind, ModelRulesStatus } from './useModelRulesData';

/** Unsaved edits of a provider. */
export function UnsavedDot({ label }: { label: string }) {
  return <span role="img" aria-label={label} className="size-1.5 shrink-0 rounded-full bg-warn" />;
}

export type ProviderRailItem = {
  key: string;
  label: string;
  /** 该 provider 下的规则 / 映射条数；0 表示尚未配置。 */
  count: number;
  dirty: boolean;
  /** No account and no rule: offered as a suggestion instead of taking a line. */
  idle?: boolean;
};

/** The providers beside their rules, above them on narrow screens. */
const WITH_RAIL = 'grid items-start gap-panels lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-x-6';

type ProviderRailProps = {
  items: readonly ProviderRailItem[];
  selected: string;
  total: number;
  disabled: boolean;
  onSelect: (provider: string) => void;
};

/** Filters the rules by provider and starts new ones: opening a provider begins editing it. */
export function ProviderRail({ items, selected, total, disabled, onSelect }: ProviderRailProps) {
  const { t } = useTranslation();
  const [custom, setCustom] = useState('');
  const railRef = useRef<HTMLDivElement | null>(null);
  const suggestionsId = useId();

  // 窄屏下导轨横向滚动：把当前项带回视野。只动导轨自身的 scrollLeft，不牵动页面滚动。
  useEffect(() => {
    const rail = railRef.current;
    if (!rail || rail.scrollWidth <= rail.clientWidth) return;
    const active = rail.querySelector<HTMLElement>('[aria-current="true"]');
    if (!active) return;
    const railBox = rail.getBoundingClientRect();
    const box = active.getBoundingClientRect();
    if (box.left >= railBox.left && box.right <= railBox.right) return;
    rail.scrollLeft += box.left - railBox.left - (railBox.width - box.width) / 2;
  }, [selected]);

  const submitCustom = (event: FormEvent) => {
    event.preventDefault();
    const value = custom.trim();
    if (!value) return;
    onSelect(value);
    setCustom('');
  };

  return (
    <nav
      className="flex min-w-0 flex-col gap-2 lg:sticky lg:top-4"
      aria-label={t('model_rules.rail_label')}
    >
      <div
        ref={railRef}
        className="flex scrollbar-none gap-1 overflow-x-auto lg:max-h-[calc(100dvh-12rem)] lg:flex-col lg:overflow-y-auto"
      >
        <RailButton active={selected === ''} count={total} onClick={() => onSelect('')}>
          {t('model_rules.scope_all')}
        </RailButton>
        {items
          .filter((item) => !item.idle)
          .map((item) => (
            <RailButton
              key={item.key}
              provider={item.key}
              active={item.key === selected}
              count={item.count}
              dirtyLabel={item.dirty ? t('model_rules.unsaved_mark') : undefined}
              onClick={() => onSelect(item.key)}
            >
              {item.label}
            </RailButton>
          ))}
      </div>
      <form onSubmit={submitCustom}>
        <InputGroup>
          <InputGroupAddon>
            <IconPlus aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            placeholder={t('model_rules.custom_provider_placeholder')}
            aria-label={t('model_rules.custom_provider_label')}
            disabled={disabled}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
            list={suggestionsId}
          />
        </InputGroup>
        <datalist id={suggestionsId}>
          {items
            .filter((item) => item.idle)
            .map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
        </datalist>
      </form>
    </nav>
  );
}

function RailButton({
  provider,
  active,
  count,
  dirtyLabel,
  onClick,
  children,
}: {
  /** Shows its logo; "All" has none. */
  provider?: string;
  active: boolean;
  count: number;
  dirtyLabel?: string;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      className={cn(
        'flex h-9 shrink-0 items-center gap-2.5 rounded-sm px-2.5 text-left font-medium text-fg-2 transition-colors duration-(--t-base) ease-ui hover:bg-glint hover:text-fg-1 focus-visible:-outline-offset-2 pointer-coarse:h-10',
        active && 'bg-surface-2 text-fg-1 hover:bg-surface-2'
      )}
      aria-current={active ? 'true' : undefined}
      onClick={onClick}
    >
      {provider ? <ProviderLogo provider={provider} className="size-4.5" /> : null}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {dirtyLabel ? <UnsavedDot label={dirtyLabel} /> : null}
      {count > 0 && <span className="text-xs text-fg-3 tabular-nums">{count}</span>}
    </button>
  );
}

export type ModelRulesWorkspaceProps = {
  kind: ModelRulesKind;
  status: ModelRulesStatus;
  errorMessage: string;
  unsupportedTitle: string;
  unsupportedDescription: string;
  onRetry: () => void;
  onBack: () => void;
  onSwitchKind: (kind: ModelRulesKind) => void;
  headerExtra?: ReactNode;
  rail?: ReactNode;
  dirtyCount: number;
  saving: boolean;
  canSave: boolean;
  onSave: () => void;
  onDiscard: () => void;
  children?: ReactNode;
};

export function ModelRulesWorkspace({
  kind,
  status,
  errorMessage,
  unsupportedTitle,
  unsupportedDescription,
  onRetry,
  onBack,
  onSwitchKind,
  headerExtra,
  rail,
  dirtyCount,
  saving,
  canSave,
  onSave,
  onDiscard,
  children,
}: ModelRulesWorkspaceProps) {
  const { t } = useTranslation();
  const swipeRef = useEdgeSwipeBack({ onBack });
  const dirty = dirtyCount > 0;
  // 保存栏退场的那一拍仍显示最后一次的非零计数，避免闪出「0 个提供商」。
  const [shownCount, setShownCount] = useState(dirtyCount);
  if (dirty && shownCount !== dirtyCount) setShownCount(dirtyCount);

  // ⌘S / Ctrl+S：有未保存更改时直接提交。键盘触发，不加任何动画。
  useEffect(() => {
    if (!dirty || !canSave) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        onSave();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canSave, dirty, onSave]);

  return (
    <div
      className="flex flex-1 flex-col gap-panels"
      // Room for the save bar.
      style={{ paddingBottom: 'var(--config-action-bar-height, 0px)' }}
      ref={swipeRef}
    >
      <div className="flex flex-col gap-1">
        <button
          type="button"
          className="inline-flex items-center gap-1 self-start text-xs text-fg-3 hover:text-fg-1 pointer-coarse:min-h-10"
          onClick={onBack}
        >
          <IconChevronLeft size={14} aria-hidden="true" />
          {t('nav.auth_files')}
        </button>
        <PageHeader
          title={t('model_rules.section_label')}
          actions={
            <>
              {status === 'ready' ? headerExtra : null}
              <SegmentedControl<ModelRulesKind>
                aria-label={t('model_rules.section_label')}
                value={kind}
                onValueChange={onSwitchKind}
                options={[
                  { value: 'excluded', label: t('model_rules.kind_excluded') },
                  { value: 'alias', label: t('model_rules.kind_alias') },
                ]}
              />
            </>
          }
        />
      </div>

      {status === 'loading' ? (
        <div className={WITH_RAIL} aria-busy="true" aria-label={t('common.loading')}>
          <Skeleton className="h-52 rounded-md max-lg:hidden" />
          <Skeleton className="h-52 rounded-md" />
        </div>
      ) : status === 'unsupported' ? (
        <EmptyState title={unsupportedTitle} description={unsupportedDescription} />
      ) : status === 'error' ? (
        <EmptyState
          title={t('notification.refresh_failed')}
          description={errorMessage || undefined}
          action={
            <Button variant="secondary" onClick={onRetry}>
              {t('common.refresh')}
            </Button>
          }
        />
      ) : (
        <div className={rail ? WITH_RAIL : undefined}>
          {rail}
          <div className="flex min-w-0 flex-col gap-panels">{children}</div>
        </div>
      )}

      {/* 与配置面板同一条悬浮保存栏：只在有未保存更改时出现，页面不常驻任何保存按钮。 */}
      <FloatingSaveBar
        visible={dirty}
        statusText={t('model_rules.unsaved_count', { count: shownCount })}
        statusTone={saving ? 'busy' : 'warning'}
        saving={saving}
        saveDisabled={!canSave}
        discardDisabled={saving}
        onSave={onSave}
        onDiscard={onDiscard}
      />
    </div>
  );
}
