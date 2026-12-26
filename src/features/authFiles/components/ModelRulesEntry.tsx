import { useTranslation } from 'react-i18next';
import { IconChevronLeft, IconRefreshCw } from '@/components/ui/icons';
import type { OAuthModelAliasEntry } from '@/types';
import {
  getTypeLabel,
  normalizeProviderKey,
  type OAuthConfigLoadError,
} from '@/features/authFiles/constants';
import { getAliasStats, getExcludedStats } from '@/features/authFiles/modelRules/draft';
import styles from './ModelRulesEntry.module.scss';

type DoorProps = {
  title: string;
  state: OAuthConfigLoadError;
  /** What is configured now; shown once loaded. */
  meta: string[];
  unsupportedText: string;
  onOpen: () => void;
  onRetry: () => void | Promise<void>;
};

/** Opens a rules page. After a failed load it retries instead of leading to an error page. */
function Door({ title, state, meta, unsupportedText, onOpen, onRetry }: DoorProps) {
  const { t } = useTranslation();
  const failed = state === 'load';
  const text =
    state === null
      ? meta
      : failed
        ? [t('notification.refresh_failed'), t('common.refresh')]
        : [state === 'unsupported' ? unsupportedText : t('common.loading')];

  return (
    <button
      type="button"
      className={styles.door}
      data-state={state ?? 'ready'}
      onClick={() => (failed ? void onRetry() : onOpen())}
      disabled={state !== null && !failed}
      aria-busy={state === 'loading' ? true : undefined}
    >
      <span className={styles.title}>{title}</span>
      <span className={styles.meta}>{text.join(' · ')}</span>
      <span className={styles.chevron} aria-hidden="true">
        {failed ? <IconRefreshCw size={16} /> : <IconChevronLeft size={16} />}
      </span>
    </button>
  );
}

export type ModelRulesEntryProps = {
  excluded: Record<string, string[]>;
  excludedError: OAuthConfigLoadError;
  modelAlias: Record<string, OAuthModelAliasEntry[]>;
  modelAliasError: OAuthConfigLoadError;
  /** Provider the list is filtered by ('all' or empty: none). Counts and links follow it. */
  scope: string;
  onOpenExcluded: (provider?: string) => void;
  onOpenAlias: (provider?: string) => void;
  onRetryExcluded: () => void | Promise<void>;
  onRetryAlias: () => void | Promise<void>;
};

const pickScope = <T,>(source: Record<string, T>, scope: string): Record<string, T> => {
  if (!scope) return source;
  return Object.fromEntries(
    Object.entries(source).filter(([provider]) => normalizeProviderKey(provider) === scope)
  );
};

/** Rules that apply to every account of a provider, with a one-line summary of each kind. */
export function ModelRulesEntry(props: ModelRulesEntryProps) {
  const { t } = useTranslation();
  const scopeKey = props.scope && props.scope !== 'all' ? normalizeProviderKey(props.scope) : '';
  const excludedStats = getExcludedStats(pickScope(props.excluded, scopeKey));
  const aliasStats = getAliasStats(pickScope(props.modelAlias, scopeKey));

  const metaFor = (providers: number, count: number, countText: string) => [
    ...(scopeKey ? [getTypeLabel(t, scopeKey)] : []),
    ...(count === 0
      ? [t('model_rules.meta_empty')]
      : scopeKey
        ? [countText]
        : [t('model_rules.meta_providers', { count: providers }), countText]),
  ];

  return (
    <section className={styles.entry} aria-labelledby="model-rules-entry-label">
      <h2 className={styles.label} id="model-rules-entry-label">
        {t('model_rules.section_label')}
      </h2>
      <div className={styles.doors}>
        <Door
          title={t('model_rules.kind_excluded')}
          state={props.excludedError}
          meta={metaFor(
            excludedStats.providers,
            excludedStats.rules,
            t('model_rules.meta_rules', { count: excludedStats.rules })
          )}
          unsupportedText={t('oauth_excluded.upgrade_required_title')}
          onOpen={() => props.onOpenExcluded(scopeKey || undefined)}
          onRetry={props.onRetryExcluded}
        />
        <Door
          title={t('model_rules.kind_alias')}
          state={props.modelAliasError}
          meta={metaFor(
            aliasStats.providers,
            aliasStats.mappings,
            t('model_rules.meta_mappings', { count: aliasStats.mappings })
          )}
          unsupportedText={t('oauth_model_alias.upgrade_required_title')}
          onOpen={() => props.onOpenAlias(scopeKey || undefined)}
          onRetry={props.onRetryAlias}
        />
      </div>
    </section>
  );
}
