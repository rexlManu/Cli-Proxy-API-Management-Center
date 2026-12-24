import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConfigTabId } from '../constants';
import { FIELDS_ROOT_CLASS } from './fields/FieldPrimitives';

/** One section of settings. The open entry of the section list is its visible title. */
export function SettingsSection({ id, children }: { id: ConfigTabId; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section className={FIELDS_ROOT_CLASS}>
      <h2 className="visually-hidden">{t(`config_management.visual.sections.${id}.title`)}</h2>
      {children}
    </section>
  );
}
