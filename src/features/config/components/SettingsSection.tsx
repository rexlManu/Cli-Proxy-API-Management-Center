import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConfigTabId } from '../constants';

/** One section of settings. The open entry of the section list is its visible title. */
export function SettingsSection({ id, children }: { id: ConfigTabId; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section className="relative flex min-w-0 flex-col gap-panels">
      <h2 className="sr-only">{t(`config_management.visual.sections.${id}.title`)}</h2>
      {children}
    </section>
  );
}
