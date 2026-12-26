import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ayane/card';
import { Stat, StatGroup, StatLabel, StatUnit, StatValue } from '@/components/ayane/stat';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { getTypeLabel } from '@/features/authFiles/constants';
import type { ForecastProvider } from '../quotaForecast';

export interface QuotaFigure {
  label: string;
  value: ReactNode;
  unit?: string;
}

/** One provider's chart on a sheet: its name, the figures that matter, then the line. */
export function QuotaChartCard({
  provider,
  figures = [],
  action,
  children,
}: {
  provider: ForecastProvider;
  figures?: readonly QuotaFigure[];
  action?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Card className="min-w-0 gap-4">
      <CardHeader className="gap-y-0">
        <CardTitle className="flex h-7.5 items-center gap-2.5">
          <ProviderLogo provider={provider} />
          {getTypeLabel(t, provider)}
        </CardTitle>
        {action ? <CardAction>{action}</CardAction> : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {figures.length > 0 ? (
          <StatGroup>
            {figures.map((figure) => (
              <Stat key={figure.label} size="sm">
                <StatLabel>{figure.label}</StatLabel>
                <StatValue>
                  {figure.value}
                  {figure.unit ? <StatUnit>{figure.unit}</StatUnit> : null}
                </StatValue>
              </Stat>
            ))}
          </StatGroup>
        ) : null}
        {children}
      </CardContent>
    </Card>
  );
}
