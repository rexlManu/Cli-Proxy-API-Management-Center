import { Suspense, lazy } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ayane/button';
import { Card } from '@/components/ayane/card';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ayane/input-group';
import { Skeleton } from '@/components/ayane/skeleton';
import { IconChevronDown, IconChevronUp, IconSearch } from '@/components/ui/icons';
import type { UseSourceSearchResult } from '../hooks/useSourceSearch';

const LazyConfigSourceEditor = lazy(() => import('./ConfigSourceEditor'));

export type SourceSearchBarProps = {
  search: UseSourceSearchResult;
  disabled: boolean;
};

/** 源码模式的搜索条：占据工具栏行的搜索槽位（与可视化模式的字段搜索同位置）。 */
export function SourceSearchBar({ search, disabled }: SourceSearchBarProps) {
  const { t } = useTranslation();
  const {
    searchQuery,
    searchResults,
    lastSearchedQuery,
    handleSearchChange,
    executeSearch,
    handleSearchKeyDown,
    handlePrevMatch,
    handleNextMatch,
  } = search;

  const cannotStep = !searchQuery || lastSearchedQuery !== searchQuery || searchResults.total === 0;

  return (
    <div className="flex min-w-0 items-center gap-1">
      <InputGroup role="presentation">
        <InputGroupInput
          value={searchQuery}
          onChange={(e) => handleSearchChange(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          placeholder={t('config_management.search_placeholder')}
          aria-label={t('config_management.search_placeholder')}
          disabled={disabled}
        />
        <InputGroupAddon align="inline-end">
          {searchQuery && lastSearchedQuery === searchQuery ? (
            <span className="text-xs tabular-nums" role="status">
              {searchResults.total > 0
                ? `${searchResults.current} / ${searchResults.total}`
                : t('config_management.search_no_results')}
            </span>
          ) : null}
          <InputGroupButton
            size="icon-xs"
            onClick={() => executeSearch('next')}
            disabled={!searchQuery || disabled}
            title={t('config_management.search_button')}
            aria-label={t('config_management.search_button')}
          >
            <IconSearch size={14} />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <Button
        variant="ghost"
        size="icon"
        onClick={handlePrevMatch}
        disabled={cannotStep}
        title={t('config_management.search_prev')}
        aria-label={t('config_management.search_prev')}
      >
        <IconChevronUp size={16} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={handleNextMatch}
        disabled={cannotStep}
        title={t('config_management.search_next')}
        aria-label={t('config_management.search_next')}
      >
        <IconChevronDown size={16} />
      </Button>
    </div>
  );
}

export type SourcePanelProps = {
  search: UseSourceSearchResult;
  value: string;
  onChange: (value: string) => void;
  theme: 'light' | 'dark';
  editable: boolean;
};

/** YAML 源码编辑面板：lazy CodeMirror（含语法高亮/折叠/内置搜索快捷键）。 */
export function SourcePanel({ search, value, onChange, theme, editable }: SourcePanelProps) {
  const { t } = useTranslation();

  return (
    <Card className="overflow-hidden py-0">
      <Suspense fallback={<Skeleton className="m-4 min-h-[420px]" />}>
        <LazyConfigSourceEditor
          editorRef={search.editorRef}
          value={value}
          onChange={onChange}
          theme={theme}
          editable={editable}
          placeholder={t('config_management.editor_placeholder')}
        />
      </Suspense>
    </Card>
  );
}
