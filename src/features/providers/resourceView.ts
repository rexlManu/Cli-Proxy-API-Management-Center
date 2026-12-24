/**
 * Pure view logic for the provider list: entries, filtering, sorting and usage lookups.
 * Kept free of React so the list behaviour can be tested without a DOM.
 */

import {
  getOpenAIProviderRecentStatusData,
  getOpenAIProviderRecentWindowStats,
  getOpenAIProviderTotalStats,
  getProviderRecentWindowStats,
  getProviderUsageKey,
  type ProviderRecentUsageMap,
} from '@/components/providers/utils';
import type { OpenAIProviderConfig } from '@/types';
import type { StatusBarData } from '@/utils/recentRequests';
import { connectionCardSummary } from './connectionCardSummary';
import { displayEndpoint } from './endpoint';
import type {
  NativeSection,
  ProviderBrand,
  ProviderGroup,
  ProviderResource,
  ProviderSortBy,
  SortDir,
} from './types';

export interface ResourceUsage {
  success: number;
  failure: number;
  statusData: StatusBarData;
}

/** One row of the provider list: a native connection, a compatible provider or Kimi. */
export interface ProviderEntry {
  id: string;
  brand: ProviderBrand;
  title: string;
  /** Safe to show: credentials inside the URL are removed. Null means the default endpoint. */
  endpoint: string | null;
  prefix: string | null;
  priority: number;
  modelCount: number;
  headerCount: number;
  keyCount: number;
  activeKeyCount: number;
  enabled: boolean;
  members: ProviderResource[];
  /** Recent request health. Kimi combines several configs and has none. */
  usage: ResourceUsage | null;
  /** Set for native connections, which are edited as a group of keys. */
  section?: NativeSection;
  /** Set for every other entry. */
  resource?: ProviderResource;
}

const sectionToEntry = (
  brand: ProviderBrand,
  section: NativeSection,
  usage: ProviderRecentUsageMap
): ProviderEntry => {
  const summary = connectionCardSummary(section, usage);
  return {
    id: `${brand}:${section.source.groupIndex}`,
    brand,
    title: section.name,
    endpoint: displayEndpoint(section.baseUrl),
    prefix: section.prefix ?? null,
    keyCount: section.keyCount,
    enabled: summary.activeKeyCount > 0,
    members: section.members,
    section,
    ...summary,
    // Keys may carry their own models, which the connection's defaults do not list.
    modelCount: section.members.length
      ? new Set(section.members.flatMap((member) => member.models)).size
      : summary.modelCount,
  };
};

/** Recent request health for a compatible provider. */
const resolveResourceUsage = (
  resource: ProviderResource,
  usage: ProviderRecentUsageMap
): ResourceUsage | null => {
  if (resource.brand !== 'openaiCompatibility') return null;
  const config = resource.raw as OpenAIProviderConfig;
  return {
    ...getOpenAIProviderTotalStats(config, usage),
    statusData: getOpenAIProviderRecentStatusData(config, usage),
  };
};

const resourceToEntry = (
  resource: ProviderResource,
  usage: ProviderRecentUsageMap
): ProviderEntry => ({
  id: resource.id,
  brand: resource.brand,
  title: resource.name ?? resource.identifier,
  endpoint: displayEndpoint(resource.baseUrl),
  prefix: resource.prefix,
  priority: resource.priority,
  modelCount: resource.modelCount,
  headerCount: resource.headerCount,
  keyCount: resource.apiKeyEntryCount,
  activeKeyCount: resource.disabled ? 0 : resource.apiKeyEntryCount,
  enabled: !resource.disabled,
  members: [resource],
  usage: resolveResourceUsage(resource, usage),
  resource,
});

/** Every configured entry in catalogue order. Provider types without entries add nothing. */
export const buildProviderEntries = (
  groups: ProviderGroup[],
  usage: ProviderRecentUsageMap
): ProviderEntry[] =>
  groups.flatMap((group) =>
    group.nativeSections
      ? group.nativeSections.map((section) => sectionToEntry(group.id, section, usage))
      : group.resources.map((resource) => resourceToEntry(resource, usage))
  );

export const matchesResourceFilter = (resource: ProviderResource, query: string): boolean => {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return [
    resource.identifier,
    resource.name,
    resource.authIndex,
    resource.apiKeyPreview,
    resource.apiKey,
    resource.baseUrl,
    resource.proxyUrl,
    resource.prefix,
  ]
    .filter(Boolean)
    .some((value) => String(value).toLowerCase().includes(normalized));
};

const getResourceRecentSuccess = (
  resource: ProviderResource,
  usage: ProviderRecentUsageMap
): number => {
  if (resource.brand === 'kimi') return 0;
  if (resource.brand === 'openaiCompatibility') {
    return getOpenAIProviderRecentWindowStats(resource.raw as OpenAIProviderConfig, usage).success;
  }
  return getProviderRecentWindowStats(
    usage,
    getProviderUsageKey(resource.brand),
    resource.apiKey ?? undefined,
    resource.baseUrl ?? undefined
  ).success;
};

/** Deduplicated, sorted model names configured across all entries. */
export const collectModels = (entries: ProviderEntry[]): string[] =>
  [...new Set(entries.flatMap((entry) => entry.members.flatMap((member) => member.models)))].sort();

/** An unavailable search field must not narrow the model picker. */
export const getModelPickerView = (models: readonly string[], query: string) => {
  const showSearch = models.length > 8;
  const term = showSearch ? query.trim().toLowerCase() : '';
  const visibleModels = term ? models.filter((name) => name.toLowerCase().includes(term)) : models;
  return { showSearch, visibleModels };
};

export interface EntryListQuery {
  filter: string;
  selectedModels: ReadonlySet<string>;
  sortBy: ProviderSortBy;
  sortDir: SortDir;
}

/** Applies the text filter, the model filter and a stable sort. */
export const selectVisibleEntries = (
  entries: ProviderEntry[],
  query: EntryListQuery,
  usage: ProviderRecentUsageMap
): ProviderEntry[] => {
  const needle = query.filter.trim().toLowerCase();
  const visible = entries.filter((entry) => {
    const entryMatch = [entry.title, entry.brand, entry.endpoint, entry.prefix].some((value) =>
      value?.toLowerCase().includes(needle)
    );
    if (entryMatch && !query.selectedModels.size) return true;
    // One matching key selects its connection, together with the sibling keys.
    return entry.members.some(
      (member) =>
        (entryMatch || matchesResourceFilter(member, needle)) &&
        (!query.selectedModels.size ||
          member.models.some((model) => query.selectedModels.has(model)))
    );
  });
  const score = (entry: ProviderEntry) =>
    query.sortBy === 'priority'
      ? entry.priority
      : entry.members.reduce((sum, member) => sum + getResourceRecentSuccess(member, usage), 0);
  return visible
    .map((entry, index) => ({ entry, index, score: query.sortBy === 'name' ? 0 : score(entry) }))
    .sort((a, b) => {
      const difference =
        query.sortBy === 'name' ? a.entry.title.localeCompare(b.entry.title) : a.score - b.score;
      const order = difference || a.index - b.index;
      return query.sortDir === 'asc' ? order : -order;
    })
    .map(({ entry }) => entry);
};

/** Kimi keeps one bundle, so choosing it again edits that bundle instead of adding a second. */
export const findEntryToEdit = (
  entries: ProviderEntry[],
  brand: ProviderBrand
): ProviderEntry | undefined =>
  brand === 'kimi' ? entries.find((entry) => entry.brand === 'kimi') : undefined;
