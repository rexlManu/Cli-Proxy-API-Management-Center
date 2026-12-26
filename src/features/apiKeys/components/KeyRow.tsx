import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { Badge } from '@/components/ayane/badge';
import { Button } from '@/components/ayane/button';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { IconChevronDown, IconCopy } from '@/components/ui/icons';
import { formatCompactNumber, maskApiKey } from '@/utils/format';
import { keyLimitLines, percent } from '../model';
import type { UsageSummary } from '@/features/usage/model';
import type { ClientKey } from '../useClientKeys';
import { KeyUsage } from './KeyUsage';
import { LimitMeter } from './LimitMeter';

/** The columns of a key, shared with the head of the list. Narrow sheets stack the cells. */
export const KEY_GRID =
  'gap-x-5 px-4 @4xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,2.4fr)_4rem_4rem_5.5rem]';

interface KeyRowProps {
  apiKey: ClientKey;
  usage: UsageSummary;
  nowMs: number;
  disabled: boolean;
  expanded: boolean;
  /** Accounts and external proxies this key may use. Null means all own accounts. */
  accountNames: string[] | null;
  externalNames: string[];
  accountName: (id: string) => string;
  providerName: (provider: string) => string;
  onToggle: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const SHOWN_NAMES = 2;

/** The column heads name the cells on wide sheets. */
const CellLabel = ({ children }: { children: ReactNode }) => (
  <span className="text-xs text-fg-3 @4xl:sr-only">{children}</span>
);

export function KeyRow({
  apiKey,
  usage,
  nowMs,
  disabled,
  expanded,
  accountNames,
  externalNames,
  accountName,
  providerName,
  onToggle,
  onCopy,
  onEdit,
  onDelete,
}: KeyRowProps) {
  const { t } = useTranslation();
  const id = useId();
  const name = apiKey.name || t('client_keys.unnamed');
  const limits = keyLimitLines(apiKey.policy, apiKey.standings);
  // Without a limit, the key's own share is the only quota figure left to show.
  const shares = apiKey.standings.filter(
    (standing) => standing.window === 'weekly' && standing.own >= 0.5
  );

  return (
    <div role="listitem" aria-labelledby={`${id}-name`}>
      <div
        className={cn(KEY_GRID, 'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-y-3 py-3.5')}
      >
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          <h2 className="flex max-w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <button
              id={`${id}-name`}
              type="button"
              disabled={disabled}
              onClick={onEdit}
              className="min-w-0 text-left wrap-anywhere hover:not-disabled:text-brand-hi pointer-coarse:min-h-10"
            >
              {name}
            </button>
            {limits.some((line) => line.reached) ? (
              <Badge variant="negative">{t('client_keys.limit_reached')}</Badge>
            ) : null}
          </h2>
          <span className="flex items-center gap-1 font-mono text-xs text-fg-3">
            {maskApiKey(apiKey.value)}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`${t('client_keys.copy')}: ${name}`}
              title={t('client_keys.copy')}
              onClick={onCopy}
              className="-my-1"
            >
              <IconCopy />
            </Button>
          </span>
        </div>

        <div className="flex min-w-0 flex-col gap-0.5 wrap-anywhere @max-4xl:col-span-2">
          <CellLabel>{t('client_keys.accounts')}</CellLabel>
          {accountNames?.length === 0 ? null : (
            <span className="text-fg-1" title={accountNames?.join('\n')}>
              {accountNames
                ? [
                    ...accountNames.slice(0, SHOWN_NAMES),
                    accountNames.length > SHOWN_NAMES
                      ? `+${accountNames.length - SHOWN_NAMES}`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(', ')
                : t('client_keys.access_all')}
            </span>
          )}
          {externalNames.length > 0 ? (
            <span>{t('client_keys.external_names', { names: externalNames.join(', ') })}</span>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-0.5 tabular-nums @max-4xl:col-span-2">
          <CellLabel>{t('client_keys.limits')}</CellLabel>
          {limits.length === 0 ? (
            <>
              <span className="text-fg-1">{t('client_keys.no_limit')}</span>
              {shares.length > 0 ? (
                <span>
                  {t('client_keys.line_own_weekly')}:{' '}
                  {shares
                    .map(({ provider, own }) => `${providerName(provider)} ${percent(own)}`)
                    .join(', ')}
                </span>
              ) : null}
            </>
          ) : (
            <ul className="flex flex-col gap-3 @max-4xl:mt-1 @4xl:gap-1.5">
              {limits.map((line) => (
                <LimitMeter
                  key={`${line.field}-${line.provider ?? ''}`}
                  line={line}
                  providerName={providerName}
                  nowMs={nowMs}
                />
              ))}
            </ul>
          )}
        </div>

        <dl className="flex gap-8 @max-4xl:col-span-2 @4xl:contents">
          {(
            [
              ['today', t('client_keys.today'), usage.today.tokens],
              ['total', t('client_keys.days', { value: usage.days.length }), usage.total.tokens],
            ] as const
          ).map(([key, label, tokens]) => (
            <div key={key} className="@4xl:text-right">
              <dt className="text-xs text-fg-3 @4xl:sr-only">{label}</dt>
              <dd className="font-semibold text-fg-1 tabular-nums">
                {formatCompactNumber(tokens)}
              </dd>
            </div>
          ))}
        </dl>

        <div className="-my-1.5 flex justify-end gap-1 @max-4xl:col-start-2 @max-4xl:row-start-1">
          <Button
            variant="ghost"
            size="icon"
            aria-expanded={expanded}
            aria-controls={expanded ? `${id}-usage` : undefined}
            aria-label={t('client_keys.show_usage', { name })}
            onClick={onToggle}
          >
            <IconChevronDown className={expanded ? 'rotate-180' : undefined} />
          </Button>
          <ActionMenu
            label={t('row_list.actions', { name })}
            items={[
              { label: t('common.edit'), onSelect: onEdit, disabled },
              {
                label: t('common.delete'),
                onSelect: onDelete,
                disabled,
                danger: true,
                separated: true,
              },
            ]}
          />
        </div>
      </div>

      {expanded ? (
        <KeyUsage
          id={`${id}-usage`}
          apiKey={apiKey}
          usage={usage}
          nowMs={nowMs}
          accountName={accountName}
          providerName={providerName}
        />
      ) : null}
    </div>
  );
}
