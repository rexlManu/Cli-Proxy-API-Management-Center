/** Card row for the account-level "use credits after the usage limit" setting. */

import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ayane/button';
import type { CodexCreditOverageEntry } from '@/types';
import { CreditOverageState } from './CreditOverageState';

export interface CodexCreditOverageRowProps {
  entry: CodexCreditOverageEntry | undefined;
  disabled: boolean;
  /** Credential name for the action's accessible name; cards repeat the visible label. */
  name: string;
  onManage: () => void;
}

export function CodexCreditOverageRow({
  entry,
  disabled,
  name,
  onManage,
}: CodexCreditOverageRowProps) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-xs">
        <span className="font-medium text-fg-2">{t('codex_quota.credit_overage_label')}</span>
        <CreditOverageState entry={entry} />
      </p>
      <Button
        variant="link"
        size="sm"
        onClick={onManage}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={t('codex_quota.credit_overage_manage_aria', { name })}
      >
        {t('codex_quota.credit_overage_manage')}
      </Button>
    </div>
  );
}
