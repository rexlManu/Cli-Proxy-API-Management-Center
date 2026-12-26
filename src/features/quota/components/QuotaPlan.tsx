import type { QuotaView } from '../view';

/** The plan name. Only the top plan of a provider stands out. */
export function QuotaPlan({ plan }: { plan: NonNullable<QuotaView['plan']> }) {
  return (
    <span data-slot="quota-plan" data-tier={plan.tier} className="data-[tier=flagship]:text-gold">
      {plan.name}
    </span>
  );
}
