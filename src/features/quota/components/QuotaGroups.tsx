/** Limits that belong to named groups, for the providers that report them that way. */

import { InfoTip } from '@/components/ui/Tooltip';
import type { ResetDisplay } from '@/utils/quota';
import type { QuotaClassMap } from '../types';
import { QuotaLimitRow } from './QuotaLimitRow';

export interface QuotaGroupView {
  id: string;
  label: string;
  description?: string;
  limits: {
    id: string;
    label: string;
    description?: string;
    percent: number;
    reset: ResetDisplay | null;
    soon?: boolean;
  }[];
}

export function QuotaGroups({
  groups,
  classes,
}: {
  groups: readonly QuotaGroupView[];
  classes: QuotaClassMap;
}) {
  return groups.map((group) => (
    <div key={group.id} className={classes.antigravityQuotaGroup}>
      <div className={classes.antigravityQuotaGroupHeader}>
        <span>
          <span className={classes.antigravityQuotaGroupTitle}>{group.label}</span>
          {group.description && <InfoTip content={group.description} label={group.label} />}
        </span>
      </div>
      {group.limits.map((limit) => (
        <QuotaLimitRow
          key={limit.id}
          classes={classes}
          label={limit.label}
          labelTitle={limit.description}
          percent={limit.percent}
          reset={limit.reset}
          soon={limit.soon}
        />
      ))}
    </div>
  ));
}
