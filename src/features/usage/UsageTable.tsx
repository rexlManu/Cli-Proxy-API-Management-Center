import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ayane/badge';
import { Progress } from '@/components/ayane/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ayane/table';
import { ProviderLogo } from '@/components/common/ProviderLogo';
import { Button } from '@/components/ui/Button';
import { formatCompactNumber } from '@/utils/format';
import type { UsageGroup } from './model';

export interface UsageName {
  name: string;
  /** Shows its logo. */
  provider?: string;
  /** An external proxy as a whole. */
  external?: boolean;
}

const NUMBERS = ['requests', 'failed', 'input', 'cached', 'output'] as const;
/** The largest rows answer most questions. The rest opens on request. */
const ROW_LIMIT = 12;

interface UsageTableProps {
  heading: string;
  /** Largest first. */
  groups: readonly UsageGroup[];
  /** All tokens, which the bars are a share of. */
  total: number;
  nameOf: (id: string) => UsageName;
}

export function UsageTable({ heading, groups, total, nameOf }: UsageTableProps) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{heading}</TableHead>
            <TableHead>{t('usage.tokens')}</TableHead>
            {NUMBERS.map((column) => (
              <TableHead key={column} className="text-right">
                {t(`client_keys.${column}`)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {(showAll ? groups : groups.slice(0, ROW_LIMIT)).map((group) => {
            const { name, provider, external } = nameOf(group.id);
            const share = total > 0 ? (group.tokens / total) * 100 : 0;
            return (
              <TableRow key={group.id}>
                <TableCell className="text-fg-1">
                  <span className="flex items-center gap-2.5">
                    {provider ? <ProviderLogo provider={provider} /> : null}
                    {name}
                    {external ? <Badge>{t('usage.external')}</Badge> : null}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="flex items-center gap-3 md:min-w-36">
                    <Progress
                      value={share}
                      aria-label={`${name}: ${t('usage.tokens')}`}
                      className="min-w-16 flex-1 max-md:hidden"
                    />
                    <span className="font-medium text-fg-1 md:w-12 md:text-right">
                      {formatCompactNumber(group.tokens)}
                    </span>
                  </span>
                </TableCell>
                {NUMBERS.map((column) => (
                  <TableCell key={column} className="text-right">
                    {formatCompactNumber(group[column])}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {groups.length > ROW_LIMIT ? (
        <Button
          variant="ghost"
          size="sm"
          className="mx-2 my-2 self-start"
          onClick={() => setShowAll((shown) => !shown)}
        >
          {showAll
            ? t('providersPage.form.showFewerEntries')
            : t('providersPage.form.showAllEntries', { count: groups.length })}
        </Button>
      ) : null}
    </>
  );
}
