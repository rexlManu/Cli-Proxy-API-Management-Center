import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ayane/card';
import type { ExternalSeat } from '@/services/api/externalProxies';
import { EXTERNAL_USAGE_DAYS, type ExternalSource } from '../useExternalSources';
import { SeatList } from './SeatList';

interface ExternalAccountsProps {
  sources: readonly ExternalSource[] | null;
  nowMs: number;
  /** Leaves out seats the page does not want, such as those of other providers. */
  filter?: (seat: ExternalSeat) => boolean;
  displayName?: (name: string) => string;
}

/** The accounts of every enabled external proxy, for pages that list accounts. */
export function ExternalAccounts({ sources, filter, ...list }: ExternalAccountsProps) {
  const { t } = useTranslation();
  return (sources ?? [])
    .filter(({ proxy, seats }) => !proxy.disabled && (!filter || !seats || seats.some(filter)))
    .map((source) => (
      <Card key={source.proxy.id} className="gap-0 pb-0">
        <CardHeader className="pb-3">
          <CardTitle>
            <Link to="/external-proxies" className="hover:text-brand-hi">
              {source.proxy.name}
            </Link>
          </CardTitle>
          <CardDescription>
            {t('external_proxies.accounts_note')}
            {source.usage
              ? ` ${t('external_proxies.usage_note', { value: EXTERNAL_USAGE_DAYS })}`
              : ''}
          </CardDescription>
        </CardHeader>
        <CardContent className="border-t border-line px-0">
          <SeatList source={source} filter={filter} {...list} />
        </CardContent>
      </Card>
    ));
}
