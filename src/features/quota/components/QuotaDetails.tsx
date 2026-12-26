/** Everything a provider reports about one account, for a card or a details panel. */

import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { InfoTip } from '@/components/ui/Tooltip';
import { useQuotaViewContext } from '../hooks/useQuotaView';
import type { QuotaCardState } from '../providers';
import type { QuotaProviderType } from '../providers/types';
import { quotaView } from '../providers/views';
import { quotaCells } from '../view';
import { QuotaLimitRow } from './QuotaLimitRow';
import { QuotaPlan } from './QuotaPlan';
import { QuotaResetCount, QuotaResetList } from './QuotaResets';

interface QuotaDetailsProps {
  type: QuotaProviderType;
  /** A state of `type` that has a reading. */
  quota: QuotaCardState;
  /** Only the limits: names, numbers and bars. Warnings stay, they say the numbers are old. */
  glance?: boolean;
  /** Off where the plan is already beside the account name. */
  showPlan?: boolean;
  /** Details the host owns. They follow the limits. */
  afterLimits?: ReactNode;
}

export function QuotaDetails({
  type,
  quota,
  glance = false,
  showPlan = !glance,
  afterLimits,
}: QuotaDetailsProps) {
  const { t } = useTranslation();
  const context = useQuotaViewContext();
  const view = useMemo(() => quotaView(type, quota, context), [type, quota, context]);
  const { plan, facts = [], groups, balances = [], resets, message, warning, breakdown } = view;
  const hasFacts = !glance && ((showPlan && plan) || facts.length > 0);

  return (
    <div className="flex min-w-0 flex-col gap-3.5">
      {warning ? (
        <p role="status" data-slot="quota-warning" className="text-xs wrap-anywhere text-warn">
          {warning}
        </p>
      ) : null}
      {hasFacts ? (
        <dl data-slot="quota-facts" className="flex flex-wrap gap-x-5 gap-y-1 text-xs tabular-nums">
          {showPlan && plan ? (
            <div data-quota-plan="" className="flex gap-1.5">
              <dt className="text-fg-3">{plan.label}</dt>
              <dd className="font-medium wrap-anywhere text-fg-1">
                <QuotaPlan plan={plan} />
              </dd>
            </div>
          ) : null}
          {facts.map((fact) => (
            <div key={fact.label} className="flex flex-wrap gap-x-1.5">
              <dt className="text-fg-3">{fact.label}</dt>
              <dd className="font-medium wrap-anywhere text-fg-1">{fact.value}</dd>
              {fact.detail ? <dd className="text-fg-3">{fact.detail}</dd> : null}
            </div>
          ))}
        </dl>
      ) : null}
      {message ? (
        <p data-slot="quota-message" className="text-fg-3">
          {message}
        </p>
      ) : null}
      {glance
        ? quotaCells(view).map((cell) => (
            <QuotaLimitRow key={cell.id} limit={cell.limit} label={cell.label} glance />
          ))
        : groups
            .filter((group) => group.limits.length > 0)
            .map((group) => (
              <div key={group.id} className="flex min-w-0 flex-col gap-3">
                {group.label ? (
                  <p data-slot="quota-group" className="text-xs font-semibold text-fg-1">
                    <span>{group.label}</span>
                    {group.description ? (
                      <InfoTip content={group.description} label={group.label} />
                    ) : null}
                  </p>
                ) : null}
                {group.limits.map((limit) => (
                  <QuotaLimitRow key={limit.id} limit={limit} />
                ))}
              </div>
            ))}
      {resets && resets.count > 0 ? (
        <QuotaResetCount label={t('codex_quota.reset_credits_label')} count={resets.count} />
      ) : null}
      {afterLimits}
      {!glance && resets ? (
        <>
          <QuotaResetList
            title={(params) => t('codex_quota.reset_credits_expiry_label', params)}
            items={resets.items}
          />
          {resets.items.length === 0 && resets.error ? (
            <p className="text-xs wrap-anywhere text-warn">{resets.error}</p>
          ) : null}
        </>
      ) : null}
      {glance ? null : balances.map((limit) => <QuotaLimitRow key={limit.id} limit={limit} />)}
      {!glance && breakdown ? (
        <div className="flex flex-col gap-0.5 text-xs text-fg-3 tabular-nums">
          <p className="font-medium text-fg-2">{breakdown.title}</p>
          {breakdown.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      ) : null}
    </div>
  );
}
