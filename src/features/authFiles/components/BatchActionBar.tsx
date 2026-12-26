import { useTranslation } from 'react-i18next';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/Button';

export type BatchActionBarProps = {
  selectionCount: number;
  selectablePageCount: number;
  selectableFilteredCount: number;
  disableControls: boolean;
  batchStatusDisabled: boolean;
  onSelectPage: () => void;
  onSelectFiltered: () => void;
  onInvertPage: () => void;
  onDeselectAll: () => void;
  onDownload: () => void;
  onEnable: () => void;
  onDisable: () => void;
  onDelete: () => void;
};

/** Actions for the selected accounts. Stays in view at the bottom of the page. */
export function BatchActionBar({
  selectionCount,
  selectablePageCount,
  selectableFilteredCount,
  disableControls,
  batchStatusDisabled,
  onSelectPage,
  onSelectFiltered,
  onInvertPage,
  onDeselectAll,
  onDownload,
  onEnable,
  onDisable,
  onDelete,
}: BatchActionBarProps) {
  const { t } = useTranslation();
  if (selectionCount === 0) return null;

  return (
    <div
      className="sticky bottom-4 z-10 mt-auto flex max-w-full items-center gap-2 self-center ay-float p-2 pl-4 transition-opacity duration-(--t-base) ease-ui max-md:w-full starting:opacity-0"
      role="toolbar"
      aria-label={t('auth_files.batch_toolbar_label')}
      aria-orientation="horizontal"
    >
      <span
        className="text-sm font-medium whitespace-nowrap text-fg-1 tabular-nums"
        aria-live="polite"
      >
        {t('auth_files.batch_selected', { count: selectionCount })}
      </span>
      <Button variant="ghost" size="sm" onClick={onDeselectAll}>
        {t('auth_files.batch_deselect')}
      </Button>
      <span className="ml-auto flex items-center gap-1 md:ml-6 md:gap-2">
        <Button variant="secondary" size="sm" onClick={onEnable} disabled={batchStatusDisabled}>
          {t('auth_files.batch_enable')}
        </Button>
        <Button variant="secondary" size="sm" onClick={onDisable} disabled={batchStatusDisabled}>
          {t('auth_files.batch_disable')}
        </Button>
        <ActionMenu
          label={t('auth_files.more_actions')}
          items={[
            {
              label: t('auth_files.batch_select_all'),
              onSelect: onSelectFiltered,
              disabled: selectableFilteredCount === 0,
            },
            ...(selectablePageCount < selectableFilteredCount
              ? [
                  {
                    label: t('auth_files.batch_select_page'),
                    onSelect: onSelectPage,
                    disabled: selectablePageCount === 0,
                  },
                ]
              : []),
            {
              label: t('auth_files.batch_invert_page'),
              onSelect: onInvertPage,
              disabled: selectablePageCount === 0,
            },
            {
              label: t('auth_files.batch_download'),
              onSelect: onDownload,
              disabled: disableControls || selectionCount === 0,
            },
            {
              label: t('common.delete'),
              onSelect: onDelete,
              disabled: disableControls || selectionCount === 0,
              danger: true,
              separated: true,
            },
          ]}
        />
      </span>
    </div>
  );
}
