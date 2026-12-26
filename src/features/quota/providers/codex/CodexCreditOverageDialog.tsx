/**
 * Dialog for the account-level "use credits after the usage limit" setting.
 * A write is explicit. An unresolved earlier write only permits same-value retries;
 * a successful retry does not prove that the earlier request has finished.
 */

import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import type { CodexCreditOverageEntry, CodexCreditOverageOperation } from '@/types';
import { Choice, ChoiceList } from '../../components/ChoiceList';
import { codexCreditOverageWriteBlocked, type CodexCreditOverageContext } from './creditOverage';
import type { CodexCreditOverageFeedback } from './useCodexCreditOverage';
import { CreditOverageState } from './CreditOverageState';

export interface CodexCreditOverageDialogProps {
  open: boolean;
  context: CodexCreditOverageContext;
  entry: CodexCreditOverageEntry | undefined;
  operation?: CodexCreditOverageOperation;
  writeDisabled?: boolean;
  contextCurrent?: boolean;
  /** Credentials in the panel that share this account user's setting. */
  sharedCredentialCount: number;
  selection: boolean | null;
  pendingTarget: boolean | null;
  feedback: CodexCreditOverageFeedback | null;
  onSelect: (value: boolean) => void;
  onSave: () => void;
  onClose: () => void;
}

export function CodexCreditOverageDialog({
  open,
  context,
  entry,
  operation,
  writeDisabled = false,
  contextCurrent = true,
  sharedCredentialCount,
  selection,
  pendingTarget,
  feedback,
  onSelect,
  onSave,
  onClose,
}: CodexCreditOverageDialogProps) {
  const { t } = useTranslation();
  const pending = pendingTarget !== null;
  const writesBlocked = writeDisabled || !contextCurrent;
  const saveDisabled =
    pending ||
    writesBlocked ||
    selection === null ||
    codexCreditOverageWriteBlocked(operation, selection);
  const unconfirmed =
    operation?.status === 'unconfirmed' ||
    (operation?.status === 'writing' && operation.unconfirmed);
  const hasBalance = context.creditsUnlimited || context.creditBalance !== null;
  const balance = context.creditsUnlimited
    ? t('codex_quota.credit_unlimited')
    : (context.creditBalance ?? '--');
  const contextMessage = !contextCurrent
    ? t('codex_quota.credit_overage_stale')
    : unconfirmed
      ? t('codex_quota.credit_overage_unconfirmed')
      : null;
  const activeFeedback = contextCurrent ? feedback : null;
  const feedbackTone = activeFeedback?.tone ?? 'warning';
  const feedbackMessage = activeFeedback?.message ?? contextMessage;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('codex_quota.credit_overage_dialog_title')}
      closeDisabled={pending}
      footer={
        <Button type="button" onClick={onSave} disabled={saveDisabled} loading={pending}>
          {t('common.save')}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-[minmax(7em,auto)_minmax(0,1fr)] gap-x-4 gap-y-1.5 *:contents [&_dt]:text-fg-3">
          <div>
            <dt>{t('codex_quota.credit_overage_account')}</dt>
            <dd className="wrap-anywhere text-fg-1">{context.accountLabel}</dd>
          </div>
          {hasBalance && (
            <div>
              <dt>{t('codex_quota.credit_balance_label')}</dt>
              <dd className="text-fg-1 tabular-nums">{balance}</dd>
            </div>
          )}
          <div>
            <dt>{t('codex_quota.credit_overage_current')}</dt>
            <dd className="flex flex-wrap items-baseline gap-x-2">
              <CreditOverageState entry={entry} />
            </dd>
          </div>
        </dl>
        <div className="flex flex-col gap-2">
          <p>{t('codex_quota.credit_overage_intro')}</p>
          <p className="text-fg-3">
            {t('codex_quota.credit_overage_scope_note')}
            {sharedCredentialCount > 1 && (
              <> {t('codex_quota.credit_overage_shared_note', { total: sharedCredentialCount })}</>
            )}
          </p>
        </div>
        <ChoiceList
          aria-label={t('codex_quota.credit_overage_label')}
          value={selection === null ? null : String(selection)}
          onValueChange={(value) => onSelect(value === 'true')}
        >
          {[true, false].map((value) => (
            <Choice
              key={String(value)}
              value={String(value)}
              disabled={
                pending || writesBlocked || codexCreditOverageWriteBlocked(operation, value)
              }
            >
              {t(value ? 'codex_quota.credit_overage_allow' : 'codex_quota.credit_overage_block')}
            </Choice>
          ))}
        </ChoiceList>
        {feedbackMessage && (
          <div
            data-tone={feedbackTone}
            className="flex flex-col gap-2 wrap-anywhere text-warn data-[tone=error]:text-negative"
            role={feedbackTone === 'error' ? 'alert' : 'status'}
          >
            <p>{feedbackMessage}</p>
            {activeFeedback && contextMessage && activeFeedback.message !== contextMessage && (
              <p>{contextMessage}</p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
