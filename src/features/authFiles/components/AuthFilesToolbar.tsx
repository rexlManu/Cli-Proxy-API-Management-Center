import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input';
import { Select, type SelectOption } from '@/components/ui/Select';
import { IconSearch } from '@/components/ui/icons';
import styles from './AuthFilesToolbar.module.scss';

export type AuthFilesToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  provider: string;
  providerOptions: SelectOption[];
  onProviderChange: (value: string) => void;
  status: string;
  statusOptions: SelectOption[];
  onStatusChange: (value: string) => void;
  sortMode: string;
  sortOptions: SelectOption[];
  onSortModeChange: (value: string) => void;
};

/** Search and filters. A filter with a single choice filters nothing, so it is left out. */
export function AuthFilesToolbar(props: AuthFilesToolbarProps) {
  const { t } = useTranslation();
  return (
    <div className={styles.toolbar}>
      <div className={styles.search}>
        <Input
          type="search"
          value={props.search}
          onChange={(event) => props.onSearchChange(event.target.value)}
          placeholder={t('auth_files.search_placeholder')}
          aria-label={t('auth_files.search_label')}
          rightElement={<IconSearch className={styles.searchIcon} size={16} />}
        />
      </div>
      {props.providerOptions.length > 2 && (
        <div className={styles.filter}>
          <Select
            value={props.provider}
            options={props.providerOptions}
            onChange={props.onProviderChange}
            ariaLabel={t('auth_files.filter_provider_label')}
          />
        </div>
      )}
      {props.statusOptions.length > 1 && (
        <div className={styles.filter}>
          <Select
            value={props.status}
            options={props.statusOptions}
            onChange={props.onStatusChange}
            ariaLabel={t('auth_files.problem_filter_label')}
          />
        </div>
      )}
      <div className={styles.filter}>
        <Select
          value={props.sortMode}
          options={props.sortOptions}
          onChange={props.onSortModeChange}
          ariaLabel={t('auth_files.sort_label')}
        />
      </div>
    </div>
  );
}
