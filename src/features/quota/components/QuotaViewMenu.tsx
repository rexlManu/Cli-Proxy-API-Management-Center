/** How the accounts are shown. Options keep the menu open, so several can change in one go. */

import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ayane/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ayane/dropdown-menu';
import { CARD_LAYOUTS, type CardLayout } from '@/components/ui/cardLayout';
import { IconSlidersHorizontal } from '@/components/ui/icons';
import {
  QUOTA_GROUPINGS,
  QUOTA_SORT_MODES,
  type QuotaGrouping,
  type QuotaSortMode,
} from '../constants';

interface QuotaViewMenuProps {
  /** Null hides the choice, because it changes nothing in this view. */
  layout: CardLayout | null;
  onLayoutChange: (layout: CardLayout) => void;
  grouping: QuotaGrouping | null;
  onGroupingChange: (grouping: QuotaGrouping) => void;
  sortMode: QuotaSortMode;
  onSortModeChange: (mode: QuotaSortMode) => void;
  showEmails: boolean;
  onShowEmailsChange: (show: boolean) => void;
}

export function QuotaViewMenu(props: QuotaViewMenuProps) {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button />}>
        <IconSlidersHorizontal aria-hidden="true" />
        {t('quota_management.view_label')}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {props.layout ? (
          <Choices
            label={t('card_layout.label')}
            value={props.layout}
            options={CARD_LAYOUTS}
            labelFor={(value) => t(`card_layout.${value}`)}
            onChange={props.onLayoutChange}
          />
        ) : null}
        {props.grouping ? (
          <Choices
            label={t('quota_management.group_label')}
            value={props.grouping}
            options={QUOTA_GROUPINGS}
            labelFor={(value) => t(`quota_management.group_${value}`)}
            onChange={props.onGroupingChange}
          />
        ) : null}
        <Choices
          label={t('quota_management.sort_label')}
          value={props.sortMode}
          options={QUOTA_SORT_MODES}
          labelFor={(value) => t(`quota_management.sort_${value}`)}
          onChange={props.onSortModeChange}
        />
        <DropdownMenuCheckboxItem
          checked={props.showEmails}
          onCheckedChange={props.onShowEmailsChange}
        >
          {t('quota_management.show_emails')}
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Choices<T extends string>({
  label,
  value,
  options,
  labelFor,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  labelFor: (value: T) => string;
  onChange: (value: T) => void;
}) {
  return (
    <>
      <DropdownMenuRadioGroup value={value} onValueChange={(next: T) => onChange(next)}>
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        {options.map((option) => (
          <DropdownMenuRadioItem key={option} value={option}>
            {labelFor(option)}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
    </>
  );
}
