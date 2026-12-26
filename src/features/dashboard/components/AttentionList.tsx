/** Accounts that need the user: an expired login, an error, or a quota block. */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ayane/button';
import { StatusFeed, StatusRow, StatusRowBody } from '@/components/ayane/status-row';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { IconChevronDown } from '@/components/ui/icons';
import { getAuthFileStatusMessage } from '@/features/authFiles/constants';
import { fileNeedsRecoverySignIn, recoverySignInLabel } from '@/features/authFiles/recoveryValue';
import type { AuthFileItem } from '@/types/authFile';
import { readUpstreamError } from '@/utils/upstreamError';

/** More rows would push the quota off the first screen. */
const VISIBLE_ROWS = 4;

type AttentionListProps = {
  problems: readonly AuthFileItem[];
  accountName: (file: AuthFileItem) => string;
};

export function AttentionList({ problems, accountName }: AttentionListProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="flex flex-col gap-2" aria-labelledby="dashboard-attention">
      <header className="flex min-h-6.5 items-center justify-between gap-3">
        <h2 id="dashboard-attention" className="text-base font-semibold text-fg-1">
          {t('dashboard.attention_title', { count: problems.length })}
        </h2>
        {problems.length > VISIBLE_ROWS && (
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={expanded}
            aria-controls="dashboard-attention-list"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded
              ? t('common.collapse')
              : t('dashboard.attention_more', { count: problems.length - VISIBLE_ROWS })}
          </Button>
        )}
      </header>
      <StatusFeed id="dashboard-attention-list">
        {(expanded ? problems : problems.slice(0, VISIBLE_ROWS)).map((file) => {
          const signIn = fileNeedsRecoverySignIn(file);
          const reason = signIn
            ? recoverySignInLabel(t, file.recovery)
            : readUpstreamError(getAuthFileStatusMessage(file)) ||
              t('dashboard.health_unavailable');
          return (
            <StatusRow
              key={file.name}
              size="sm"
              tone={signIn ? 'negative' : 'warn'}
              className="max-sm:flex-nowrap"
              render={<Link to={`/auth-files?search=${encodeURIComponent(file.name)}`} />}
            >
              <ProviderLogo provider={String(file.type ?? file.provider ?? '')} />
              <StatusRowBody className="flex-col items-start gap-0.5 md:flex-row md:items-center md:gap-4">
                <span className="max-w-full shrink-0 truncate text-sm font-semibold text-fg-1 md:max-w-1/2">
                  {accountName(file)}
                </span>
                <span
                  className="line-clamp-2 min-w-0 text-sm wrap-anywhere text-fg-2"
                  title={reason}
                >
                  {reason}
                </span>
              </StatusRowBody>
              <IconChevronDown size={16} className="shrink-0 -rotate-90 text-fg-3" />
            </StatusRow>
          );
        })}
      </StatusFeed>
    </section>
  );
}
