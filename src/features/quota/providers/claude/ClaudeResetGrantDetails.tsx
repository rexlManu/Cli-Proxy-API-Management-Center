import { useTranslation } from 'react-i18next';
import { useNow } from '@/hooks/useNow';
import type { AnthropicResetGrant } from '@/services/api/claudeResetGrants';
import { buildResetDisplay, parseIsoToMs } from '@/utils/quota';
import { QuotaResetList } from '../../components/QuotaResets';

/** Every unspent grant with its expiry. One grant can hold several resets. */
export function ClaudeResetGrantDetails({ grants }: { grants: readonly AnthropicResetGrant[] }) {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const remaining = grants
    .filter((grant) => grant.resetsLeft > 0)
    .sort((a, b) => (parseIsoToMs(a.endsAt) ?? Infinity) - (parseIsoToMs(b.endsAt) ?? Infinity));

  return (
    <QuotaResetList
      title={(params) => t('claude_reset.expiry_title', params)}
      items={remaining.map((grant, index) => ({
        id: grant.id,
        label: `${grant.label || t('claude_reset.grant_number', { index: index + 1 })} · ${t(
          'claude_reset.count',
          { left: grant.resetsLeft, total: grant.resetsTotal }
        )}`,
        expires: buildResetDisplay(null, parseIsoToMs(grant.endsAt), now, i18n.resolvedLanguage),
      }))}
    />
  );
}
