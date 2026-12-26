import { useTranslation } from 'react-i18next';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ayane/input-group';
import { IconSearch } from '@/components/ui/icons';
import { Select, type SelectOption } from '@/components/ui/Select';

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
  const filter = 'min-w-32 flex-1 md:max-w-44';
  return (
    <div className="flex flex-wrap items-center gap-2">
      <InputGroup className="basis-full md:max-w-80 md:basis-64">
        <InputGroupAddon>
          <IconSearch aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          value={props.search}
          onChange={(event) => props.onSearchChange(event.target.value)}
          placeholder={t('auth_files.search_placeholder')}
          aria-label={t('auth_files.search_label')}
        />
      </InputGroup>
      {props.providerOptions.length > 2 && (
        <Select
          className={filter}
          value={props.provider}
          options={props.providerOptions}
          onChange={props.onProviderChange}
          ariaLabel={t('auth_files.filter_provider_label')}
        />
      )}
      {props.statusOptions.length > 1 && (
        <Select
          className={filter}
          value={props.status}
          options={props.statusOptions}
          onChange={props.onStatusChange}
          ariaLabel={t('auth_files.problem_filter_label')}
        />
      )}
      <Select
        className={filter}
        value={props.sortMode}
        options={props.sortOptions}
        onChange={props.onSortModeChange}
        ariaLabel={t('auth_files.sort_label')}
      />
    </div>
  );
}
