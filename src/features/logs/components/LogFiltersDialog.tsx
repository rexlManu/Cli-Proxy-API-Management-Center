import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import type { useLogFilters } from '../hooks/useLogFilters';
import { HTTP_METHODS, STATUS_GROUPS } from '../model/logTypes';
import styles from '../LogsPage.module.scss';

export interface LogFiltersDialogProps {
  open: boolean;
  filters: ReturnType<typeof useLogFilters>;
  onClose: () => void;
}

interface Choice {
  key: string;
  label: string;
  count: number;
  active: boolean;
  toggle: () => void;
}

/** Method, status and path of the loaded lines. Values that never occur are left out. */
export function LogFiltersDialog({ open, filters, onClose }: LogFiltersDialogProps) {
  const { t } = useTranslation();
  const groups: { label: string; choices: Choice[] }[] = [
    {
      label: t('logs.filter_method'),
      choices: HTTP_METHODS.map((method) => ({
        key: method,
        label: method,
        count: filters.methodCounts[method] ?? 0,
        active: filters.methodFilterSet.has(method),
        toggle: () => filters.toggleMethodFilter(method),
      })),
    },
    {
      label: t('logs.filter_status'),
      choices: STATUS_GROUPS.map((group) => ({
        key: group,
        label: t(`logs.filter_status_${group}`),
        count: filters.statusCounts[group] ?? 0,
        active: filters.statusFilterSet.has(group),
        toggle: () => filters.toggleStatusFilter(group),
      })),
    },
    {
      label: t('logs.filter_path'),
      choices: filters.pathOptions.map(({ path, count }) => ({
        key: path,
        label: path,
        count,
        active: filters.pathFilterSet.has(path),
        toggle: () => filters.togglePathFilter(path),
      })),
    },
  ];
  const shown = groups
    .map((group) => ({
      ...group,
      choices: group.choices.filter((choice) => choice.count > 0 || choice.active),
    }))
    .filter((group) => group.choices.length > 0);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('logs.filter_panel_title')}
      width={560}
      footer={
        <>
          <Button
            variant="ghost"
            onClick={filters.clearStructuredFilters}
            disabled={!filters.hasStructuredFilters}
          >
            {t('logs.clear_filters')}
          </Button>
          <Button onClick={onClose}>{t('common.close')}</Button>
        </>
      }
    >
      <div className={styles.filterGroups}>
        {shown.length === 0 ? <p className={styles.note}>{t('logs.filter_path_empty')}</p> : null}
        {shown.map((group) => (
          <fieldset key={group.label} className={styles.filterGroup}>
            <legend>{group.label}</legend>
            {group.choices.map((choice) => (
              <button
                key={choice.key}
                type="button"
                className={styles.filterChoice}
                aria-pressed={choice.active}
                onClick={choice.toggle}
              >
                {choice.label} <span>{choice.count}</span>
              </button>
            ))}
          </fieldset>
        ))}
      </div>
    </Modal>
  );
}
