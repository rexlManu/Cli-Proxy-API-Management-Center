/**
 * One account: its name and plan, what is left, and a menu with its actions. Drawn as a row
 * in the list and as a card in the card layouts.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ProviderArtwork } from '@/components/common/ProviderArtwork';
import { Button } from '@/components/ui/Button';
import { IconChevronDown, IconEllipsis } from '@/components/ui/icons';
import {
  getAuthFileIcon,
  getThemeSurfaceIconBackground,
  getTypeLabel,
  isThemeSurfaceIconProvider,
} from '@/features/authFiles/constants';
import { useNow } from '@/hooks/useNow';
import type { AnthropicResetGrant } from '@/services/api/claudeResetGrants';
import type { ClaudeQuotaState, CodexQuotaState, ResolvedTheme } from '@/types';
import { formatInstantShort, parseIsoToMs, resolveResetMs } from '@/utils/quota';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { getQuotaDisplayName } from '@/utils/quota/identity';
import { formatRelativeInstant } from '@/utils/quota/relativeTime';
import { maskQuotaEmail, quotaAccountName } from '../ledger';
import { isQuotaRefreshDisabled, type QuotaFileEntry } from '../logic';
import { QUOTA_ADAPTERS, type QuotaCardState } from '../providers';
import { ClaudeResetGrantDetails } from '../providers/claude/ClaudeResetGrantDetails';
import { ClaudeResetGrantDialog } from '../providers/claude/ClaudeResetGrantDialog';
import { useClaudeResetGrants } from '../providers/claude/ClaudeResetGrants';
import { hasClaudeUsageData } from '../providers/claude/data';
import { CodexCreditOverageDialog } from '../providers/codex/CodexCreditOverageDialog';
import { CodexCreditOverageRow } from '../providers/codex/CodexCreditOverageRow';
import { useCodexCreditOverage } from '../providers/codex/useCodexCreditOverage';
import { quotaPlanLabel } from '../providers/planLabel';
import { bindQuotaClasses } from '../types';
import { QuotaErrorMessage } from './QuotaErrorMessage';
import { QuotaMenu, type QuotaMenuItem } from './QuotaMenu';
import { QuotaResetCount } from './QuotaResetCount';
import bodyStyles from './QuotaBody.module.scss';
import styles from './QuotaCard.module.scss';

// Provider bodies share a checked CSS class contract.
const quotaClasses = bindQuotaClasses(bodyStyles, 'QuotaBody.module.scss');

export type QuotaCardProps = {
  entry: QuotaFileEntry;
  layout?: 'cards' | 'ledger';
  showEmails?: boolean;
  /** Off below a heading that already names the provider. */
  showProvider?: boolean;
  quota?: QuotaCardState;
  /** The state to draw: the last reading while a new one is on its way. */
  shown?: QuotaCardState;
  resolvedTheme: ResolvedTheme;
  canRefresh: boolean;
  resetting: boolean;
  /**
   * Compact layout only: true shows the glance card (name, plan, one line per limit),
   * false the full card. Undefined (other layouts) shows the full card with no toggle.
   */
  glance?: boolean;
  onToggleGlance?: () => void;
  /** Codex only: credentials in the panel sharing this account user's credit setting. */
  creditOverageSharedCount?: number;
  onRefresh: () => void;
  onReset: () => void;
};

export function QuotaCard({
  entry,
  layout = 'cards',
  showEmails = true,
  showProvider = true,
  quota,
  shown = quota,
  resolvedTheme,
  canRefresh,
  resetting,
  glance,
  onToggleGlance,
  creditOverageSharedCount = 1,
  onRefresh,
  onReset,
}: QuotaCardProps) {
  const { t, i18n } = useTranslation();
  const adapter = QUOTA_ADAPTERS[entry.type];
  const file = entry.file;
  const isRow = layout === 'ledger';
  const limitsOnly = isRow || glance === true;
  const now = useNow(limitsOnly);

  const status = quota?.status ?? 'idle';
  const loading = status === 'loading';
  // Claude keeps its last reading in the store, also after a failed refresh.
  const hasReading =
    shown?.status === 'success' ||
    (entry.type === 'claude' && hasClaudeUsageData(shown as ClaudeQuotaState | undefined));

  const observedAt = hasReading ? parseIsoToMs((shown as ClaudeQuotaState).observedAt) : null;

  const providerType =
    entry.type === 'plugin'
      ? String(
          file.quotaProvider ?? file['quota_provider'] ?? file.provider ?? file.type ?? 'plugin'
        )
      : entry.type;
  const typeLabel = getTypeLabel(t, providerType);
  // The account as every other page names it. The full file name stays in the tooltip.
  const fullName = getQuotaDisplayName(file);
  const identity = deriveAuthFileIdentity(file);
  const accountName =
    identity.kind === 'fileName' ? quotaAccountName(fullName, providerType) : identity.primary;
  const visibleName = showEmails ? fullName : maskQuotaEmail(fullName);
  const name = showEmails ? accountName : maskQuotaEmail(accountName);

  const claudeReset = useClaudeResetGrants(
    file,
    entry.type === 'claude' && status !== 'idle',
    !canRefresh || loading || resetting,
    quota,
    onRefresh
  );
  const creditOverage = useCodexCreditOverage(
    file,
    entry.type === 'codex' ? (quota as CodexQuotaState | undefined) : undefined,
    !canRefresh || loading || resetting
  );

  const plan = (() => {
    if (!limitsOnly || !hasReading) return '';
    const renewal =
      entry.type === 'codex'
        ? resolveResetMs([(shown as CodexQuotaState).subscriptionActiveUntil ?? null])
        : null;
    return [
      quotaPlanLabel(t, entry.type, shown),
      renewal !== null &&
        renewal > now &&
        t('quota_management.renews', {
          time: formatRelativeInstant(renewal, now, i18n.resolvedLanguage),
        }),
    ]
      .filter(Boolean)
      .join(' · ');
  })();

  const showClaudeResets = entry.type === 'claude' && status !== 'idle';
  // Kept while the grants are read again, so a refresh does not make them blink.
  const [bankedResets, setBankedResets] = useState<readonly AnthropicResetGrant[]>([]);
  if (claudeReset.readGrants && claudeReset.readGrants !== bankedResets) {
    setBankedResets(claudeReset.readGrants);
  }
  const openResets = bankedResets.filter((grant) => grant.resetsLeft > 0);
  const afterLimits = showClaudeResets ? (
    <>
      {limitsOnly ? (
        openResets.length > 0 && (
          <QuotaResetCount
            label={t('claude_reset.title')}
            count={openResets.reduce((sum, grant) => sum + grant.resetsLeft, 0)}
            expiries={openResets.map((grant) => grant.endsAt)}
            classes={quotaClasses}
          />
        )
      ) : (
        <ClaudeResetGrantDetails grants={bankedResets} classes={quotaClasses} />
      )}
      {/* An unresolved reset may have been spent, so every layout says so. */}
      {claudeReset.message && (!limitsOnly || claudeReset.pendingGrantId) && (
        <div role="status" className={quotaClasses.codexResetCreditsError}>
          {t(`claude_reset.${claudeReset.message}`)}
        </div>
      )}
    </>
  ) : creditOverage.visible && !limitsOnly ? (
    <CodexCreditOverageRow
      entry={creditOverage.entry}
      classes={quotaClasses}
      disabled={creditOverage.blocked}
      name={name}
      onManage={creditOverage.openDialog}
    />
  ) : undefined;

  const actions: QuotaMenuItem[] = [
    {
      id: 'refresh',
      label: t('auth_files.quota_refresh_single'),
      onSelect: onRefresh,
      disabled: isQuotaRefreshDisabled(canRefresh, loading, resetting || claudeReset.busy),
    },
  ];
  // Unknown counts keep the action, because its dialog can still check.
  if (showClaudeResets && claudeReset.count !== 0) {
    actions.push({
      id: 'claude-reset',
      label: t(`claude_reset.${claudeReset.buttonLabel}`),
      onSelect: claudeReset.openDialog,
      disabled: claudeReset.blocked,
    });
  }
  if (status === 'success' && adapter.resetQuota && quota && adapter.canResetQuota?.(quota)) {
    actions.push({
      id: 'codex-reset',
      label: t('codex_quota.reset_button'),
      onSelect: onReset,
      disabled: !canRefresh || resetting,
    });
  }
  if (creditOverage.visible && limitsOnly) {
    actions.push({
      id: 'credit-overage',
      label: t('codex_quota.credit_overage_label'),
      onSelect: creditOverage.openDialog,
      disabled: creditOverage.blocked,
    });
  }

  const toggleLabel = t(glance ? 'card_layout.show_details' : 'card_layout.hide_details');

  return (
    <article
      className={isRow ? styles.row : styles.card}
      data-quota-glance={glance ? '' : undefined}
    >
      <header className={styles.head}>
        {showProvider && (
          <span
            className={styles.icon}
            title={typeLabel}
            style={
              isThemeSurfaceIconProvider(providerType)
                ? { background: getThemeSurfaceIconBackground(resolvedTheme) }
                : undefined
            }
          >
            <ProviderArtwork
              provider={providerType}
              src={getAuthFileIcon(providerType, resolvedTheme)}
              className={styles.artwork}
            >
              {typeLabel.slice(0, 1).toUpperCase()}
            </ProviderArtwork>
          </span>
        )}
        <div className={styles.identity}>
          <h3 className={styles.name} title={visibleName}>
            {name}
          </h3>
          {plan && <p className={styles.plan}>{plan}</p>}
        </div>
      </header>

      <div className={styles.tools}>
        {glance !== undefined && (
          <button
            type="button"
            className={`${styles.tool} ${styles.glanceToggle}`}
            onClick={onToggleGlance}
            aria-expanded={!glance}
            aria-label={`${toggleLabel}: ${name}`}
            title={toggleLabel}
          >
            <IconChevronDown size={16} />
          </button>
        )}
        <QuotaMenu
          label={t('quota_management.account_actions', { name })}
          className={styles.tool}
          groups={[{ id: 'actions', items: actions }]}
        >
          <IconEllipsis size={16} />
        </QuotaMenu>
      </div>

      <div className={styles.body} aria-busy={loading} data-steady={loading && hasReading}>
        {loading && (
          <span role="status" className={styles.srOnly}>
            {t(`${adapter.i18nPrefix}.loading`)}
          </span>
        )}
        {status === 'error' && quota && (
          <div className={styles.error} role="alert">
            <p>
              <QuotaErrorMessage quota={quota} i18nPrefix={adapter.i18nPrefix} />
              {observedAt !== null && (
                <span>
                  {' '}
                  {t('quota_management.values_from', { time: formatInstantShort(observedAt) })}
                </span>
              )}
            </p>
            <Button variant="secondary" size="sm" onClick={onRefresh} disabled={!canRefresh}>
              {t('common.try_again')}
            </Button>
          </div>
        )}
        {hasReading && shown ? (
          <adapter.Body
            // The line above already says that these values are old.
            quota={status === 'error' ? ({ ...shown, stale: false } as QuotaCardState) : shown}
            classes={quotaClasses}
            limitsOnly={limitsOnly}
            afterLimits={afterLimits}
          />
        ) : loading ? (
          [0, 1].map((line) => <span key={line} className={styles.waiting} aria-hidden="true" />)
        ) : (
          status === 'idle' && (
            <div className={styles.idle}>
              <Button variant="secondary" size="sm" onClick={onRefresh} disabled={!canRefresh}>
                {t(`${adapter.i18nPrefix}.idle`)}
              </Button>
            </div>
          )
        )}
      </div>

      {entry.type === 'claude' && (
        <ClaudeResetGrantDialog
          open={claudeReset.open}
          grants={claudeReset.grants}
          selected={claudeReset.selected}
          canRedeemGrant={claudeReset.canRedeemGrant}
          onSelect={claudeReset.selectGrant}
          busy={claudeReset.busy}
          loading={claudeReset.loading}
          pendingGrantId={claudeReset.pendingGrantId}
          message={claudeReset.message}
          name={name}
          onConfirm={() => void claudeReset.confirm()}
          onClose={claudeReset.closeDialog}
        />
      )}
      {creditOverage.context && (
        <CodexCreditOverageDialog
          open={creditOverage.open}
          context={creditOverage.context}
          entry={creditOverage.entry}
          operation={creditOverage.operation}
          writeDisabled={creditOverage.writeDisabled}
          contextCurrent={creditOverage.contextCurrent}
          sharedCredentialCount={creditOverageSharedCount}
          selection={creditOverage.selection}
          pendingTarget={creditOverage.pendingTarget}
          feedback={creditOverage.feedback}
          onSelect={creditOverage.selectValue}
          onSave={() => void creditOverage.save()}
          onClose={creditOverage.closeDialog}
        />
      )}
    </article>
  );
}
