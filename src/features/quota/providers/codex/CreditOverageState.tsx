import { useTranslation } from 'react-i18next';
import type { CodexCreditOverageEntry } from '@/types';
import {
  formatCodexCreditOverageConfirmedAt,
  resolveCodexCreditOverageState,
} from './creditOverage';

/** What the panel knows of the setting. Only a confirmed write carries its time. */
export function CreditOverageState({ entry }: { entry: CodexCreditOverageEntry | undefined }) {
  const { t } = useTranslation();
  const state = resolveCodexCreditOverageState(entry);
  return (
    <>
      <span
        data-state={state}
        // Unconfirmed needs another look. Allowed is a choice, not a problem.
        className="text-fg-1 data-[state=unconfirmed]:text-warn data-[state=unknown]:text-fg-3 data-[state=writing]:text-fg-3"
      >
        {t(`codex_quota.credit_overage_state_${state}`)}
      </span>
      {entry?.status === 'known' ? (
        <span className="text-xs text-fg-3 tabular-nums">
          {t('codex_quota.credit_overage_confirmed_at', {
            time: formatCodexCreditOverageConfirmedAt(entry.at),
          })}
        </span>
      ) : null}
    </>
  );
}
