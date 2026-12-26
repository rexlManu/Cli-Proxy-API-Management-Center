import { useId, type ReactNode } from 'react';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ayane/card';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { UnsavedDot } from './ModelRulesWorkspace';

export type RuleGroupProps = {
  provider: string;
  label: string;
  /** How much is configured; left out while nothing is. */
  summary?: string;
  dirty: boolean;
  dirtyLabel: string;
  actions?: ReactNode;
  children: ReactNode;
};

/** The rules of one provider, used by both kinds of rules. */
export function RuleGroup({
  provider,
  label,
  summary,
  dirty,
  dirtyLabel,
  actions,
  children,
}: RuleGroupProps) {
  const headingId = useId();
  return (
    <Card aria-labelledby={headingId}>
      <CardHeader>
        <CardTitle
          className="flex min-h-6.5 min-w-0 flex-wrap items-center gap-x-2.5"
          id={headingId}
        >
          <ProviderLogo provider={provider} />
          {label}
          {dirty ? <UnsavedDot label={dirtyLabel} /> : null}
          {summary ? (
            <span className="text-xs font-normal text-fg-3 tabular-nums">{summary}</span>
          ) : null}
        </CardTitle>
        {actions ? <CardAction>{actions}</CardAction> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
