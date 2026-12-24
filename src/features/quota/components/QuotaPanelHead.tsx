import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { getAuthFileIcon, getTypeLabel } from '@/features/authFiles/constants';
import type { ResolvedTheme } from '@/types';
import type { ForecastProvider } from '../quotaForecast';
import styles from './QuotaForecast.module.scss';

/** Provider name above a chart, with room for the controls of that chart. */
export function QuotaPanelHead({
  provider,
  resolvedTheme,
  children,
}: {
  provider: ForecastProvider;
  resolvedTheme: ResolvedTheme;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const icon = getAuthFileIcon(provider, resolvedTheme);
  return (
    <header className={styles.panelHead}>
      {icon && <img src={icon} alt="" width={18} height={18} />}
      <h3>{getTypeLabel(t, provider)}</h3>
      {children}
    </header>
  );
}
