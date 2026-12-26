/** Codex usage windows, the subscription, credits and manual resets. */

import type { CodexQuotaState } from '@/types';
import { formatDateTimeValue } from '@/utils/format';
import { buildResetDisplay, formatInstantShort, parseIsoToMs, resolveResetMs } from '@/utils/quota';
import { resolveCodexCardTier } from '../../cardTier';
import { collectQuotaRowInstants, pickUrgentRowId, resetCreditRowId } from '../../resetSchedule';
import {
  nextExpiry,
  percentLeft,
  type QuotaFact,
  type QuotaView,
  type QuotaViewContext,
} from '../../view';
import { codexPlanLabel } from './planLabel';

export function codexQuotaView(
  quota: CodexQuotaState,
  { t, now, language }: QuotaViewContext
): QuotaView {
  // Windows and reset credits compete for the same emphasis, but only during
  // the final hour before the reset or expiry.
  const urgent = pickUrgentRowId(collectQuotaRowInstants('codex', quota), now);
  const windows = quota.windows ?? [];
  const planName = codexPlanLabel(t, quota.planType);
  const activeUntil = quota.subscriptionActiveUntil ?? null;
  const renewsAtMs = resolveResetMs([activeUntil]);
  const renewal = activeUntil
    ? buildResetDisplay(
        renewsAtMs === null ? formatDateTimeValue(activeUntil) : null,
        renewsAtMs,
        now,
        language
      )
    : null;
  const credits = quota.creditsUnlimited
    ? t('codex_quota.credit_unlimited')
    : (quota.creditBalance ?? null);

  const facts: QuotaFact[] = [];
  if (renewal) {
    facts.push({
      label: t('codex_quota.expires_label'),
      value: renewal.absolute,
      detail: renewal.relative,
    });
  }
  if (credits !== null) {
    facts.push({ label: t('codex_quota.credit_balance_label'), value: credits });
  }

  return {
    plan: planName
      ? {
          label: t('codex_quota.plan_label'),
          name: planName,
          tier: resolveCodexCardTier(quota.planType),
        }
      : undefined,
    renewsAtMs,
    facts,
    message: windows.length === 0 ? t('codex_quota.empty_windows') : undefined,
    groups: [
      {
        id: 'windows',
        limits: windows.map((window) => ({
          id: window.id,
          label: window.labelKey ? t(window.labelKey, window.labelParams ?? {}) : window.label,
          percent: percentLeft(window.usedPercent),
          reset: buildResetDisplay(window.resetLabel, window.resetAtMs, now, language),
          soon: window.id === urgent,
        })),
      },
    ],
    resets: {
      count: quota.rateLimitResetCreditsAvailableCount ?? 0,
      nextExpiry: nextExpiry(
        (quota.rateLimitResetCredits ?? []).map((credit) => credit.expiresAt),
        { now, language }
      ),
      items: (quota.rateLimitResetCredits ?? []).map((credit, index) => {
        const expiresAtMs = parseIsoToMs(credit.expiresAt);
        const id = resetCreditRowId(credit, index);
        return {
          id,
          label: t('codex_quota.reset_credit_number', { index: index + 1 }),
          expires: buildResetDisplay(
            expiresAtMs === null ? credit.expiresAt : formatInstantShort(expiresAtMs),
            expiresAtMs,
            now,
            language
          ),
          soon: id === urgent,
        };
      }),
      error: quota.rateLimitResetCreditsError
        ? t('codex_quota.reset_credits_expiry_failed', {
            message: quota.rateLimitResetCreditsError,
          })
        : undefined,
    },
  };
}
