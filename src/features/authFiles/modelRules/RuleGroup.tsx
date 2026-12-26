import { ProviderArtwork } from '@/components/common/ProviderArtwork';
import { useId, type ReactNode } from 'react';
import { IconNetwork } from '@/components/ui/icons';
import styles from './ModelRules.module.scss';

export type RuleGroupProps = {
  provider: string;
  label: string;
  icon: string | null;
  /** How much is configured; left out while nothing is. */
  summary?: string;
  dirty: boolean;
  dirtyLabel: string;
  actions?: ReactNode;
  children: ReactNode;
};

/** The rules of one provider, used by both kinds of rules. */
export function RuleGroup({
  provider,
  label,
  icon,
  summary,
  dirty,
  dirtyLabel,
  actions,
  children,
}: RuleGroupProps) {
  const headingId = useId();
  return (
    <section className={styles.group} aria-labelledby={headingId}>
      <header className={styles.groupHead}>
        <span className={styles.groupIcon} aria-hidden="true">
          <ProviderArtwork provider={provider} src={icon}>
            <IconNetwork size={20} />
          </ProviderArtwork>
        </span>
        <h2 className={styles.groupTitle} id={headingId}>
          {label}
          {dirty ? <span className={styles.groupDirty} role="img" aria-label={dirtyLabel} /> : null}
        </h2>
        {summary ? <p className={styles.groupSummary}>{summary}</p> : null}
        {actions ? <div className={styles.groupActions}>{actions}</div> : null}
      </header>
      {children}
    </section>
  );
}
