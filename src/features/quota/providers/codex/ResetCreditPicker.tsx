import { useId } from 'react';
import type { TFunction } from 'i18next';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { formatDateTimeValue } from '@/utils/format';
import type { selectableResetCredits } from '@/utils/quota/resetCredits';
import { Choice, ChoiceList } from '../../components/ChoiceList';

type ResetCreditOption = ReturnType<typeof selectableResetCredits>[number];

interface ResetCreditPickerProps {
  fileName: string;
  options: readonly ResetCreditOption[];
  defaultId: string;
  onSelect: (creditId: string) => void;
  t: TFunction;
}

/** Earliest expiry first and preselected; the original reset number stays as the row name. */
export function ResetCreditPicker({
  fileName,
  options,
  defaultId,
  onSelect,
  t,
}: ResetCreditPickerProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  return (
    <div className="flex flex-col gap-2">
      <FieldLabel
        id={labelId}
        label={t('codex_quota.reset_credit_select')}
        hint={t('codex_quota.reset_credit_hint', { name: fileName })}
        hintId={hintId}
      />
      <div className="max-h-[15.5rem] overflow-y-auto">
        <ChoiceList
          aria-labelledby={labelId}
          aria-describedby={hintId}
          defaultValue={defaultId}
          onValueChange={(creditId) => onSelect(String(creditId))}
        >
          {options.map(({ id: creditId, index, expiresAt }) => (
            <Choice key={index} value={creditId}>
              <span className="whitespace-nowrap text-fg-1">
                {t('codex_quota.reset_credit_number', { index: index + 1 })}
              </span>
              <time className="ml-auto text-right text-fg-3 tabular-nums" dateTime={expiresAt}>
                {t('quota_management.expires', { time: formatDateTimeValue(expiresAt) })}
              </time>
            </Choice>
          ))}
        </ChoiceList>
      </div>
    </div>
  );
}
