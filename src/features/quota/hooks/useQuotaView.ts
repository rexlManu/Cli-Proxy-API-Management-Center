import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNow } from '@/hooks/useNow';
import type { QuotaCardState } from '../providers';
import type { QuotaProviderType } from '../providers/types';
import { quotaView } from '../providers/views';
import type { QuotaViewContext } from '../view';

/** What a view needs besides the quota. Its clock ticks, so countdowns stay right. */
export function useQuotaViewContext(): QuotaViewContext {
  const { t, i18n } = useTranslation();
  const now = useNow();
  const language = i18n.resolvedLanguage;
  return useMemo(() => ({ t, now, language }), [t, now, language]);
}

/** The view of one account, or null while it has no reading. */
export function useQuotaView(type: QuotaProviderType, quota: QuotaCardState | null | undefined) {
  const context = useQuotaViewContext();
  return useMemo(() => (quota ? quotaView(type, quota, context) : null), [type, quota, context]);
}
