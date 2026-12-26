import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useAuthStore } from '@/stores';
import type { PluginStoreEntry } from '@/types';
import { getStoreEntryDisplay } from '../pluginStoreMetadata';
import {
  buildRepositoryURL,
  getPluginConfirmToken,
  getPluginRepositorySlug,
  isDefaultPluginStoreSource,
  resolvePluginAssetURL,
} from '../pluginResources';
import { PluginLogo } from './PluginRow';
import rowStyles from './PluginRow.module.scss';
import styles from './PluginInstallGateModal.module.scss';

interface PluginInstallGateModalProps {
  open: boolean;
  entry: PluginStoreEntry | null;
  isUpdate: boolean;
  installing: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

export function PluginInstallGateModal({
  open,
  entry,
  isUpdate,
  installing,
  onClose,
  onConfirm,
}: PluginInstallGateModalProps) {
  const { t, i18n } = useTranslation();
  const apiBase = useAuthStore((state) => state.apiBase);
  const [step, setStep] = useState(1);
  const [typed, setTyped] = useState('');
  const [wasOpen, setWasOpen] = useState(false);

  // Reset the gauntlet to step 1 on each fresh open. Adjusting state during render
  // (React's "you might not need an effect" guidance) avoids a setState-in-effect.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setStep(1);
      setTyped('');
    }
  }

  if (!entry) return null;

  const title = getStoreEntryDisplay(entry, i18n.language).name || entry.id;
  const repoSlug = getPluginRepositorySlug(entry.repository);
  const repositoryURL = buildRepositoryURL(entry.repository);
  const repoLabel = repoSlug || entry.id;
  const token = getPluginConfirmToken(entry);
  const logo = resolvePluginAssetURL(entry.logo, apiBase);
  const rawSourceText = entry.sourceName || entry.sourceUrl;
  const sourceText = isDefaultPluginStoreSource(entry)
    ? t('plugin_store.cli_proxy_api_source')
    : rawSourceText;
  const tokenMatches = typed.trim() === token;

  const handleClose = () => {
    if (installing) return;
    onClose();
  };

  const handleFinalConfirm = async () => {
    try {
      await onConfirm();
    } catch {
      // The caller surfaces the error via a notification; stay on this step.
    }
  };

  const identity = (
    <div className={styles.identity}>
      <div className={rowStyles.logo} aria-hidden="true">
        <PluginLogo key={logo} src={logo} />
      </div>
      <div className={rowStyles.text}>
        {repositoryURL ? (
          <a
            className={styles.repository}
            href={repositoryURL}
            target="_blank"
            rel="noreferrer"
            title={t('plugin_store.open_repository')}
          >
            {repoLabel}
          </a>
        ) : (
          <span className={styles.repository}>{repoLabel}</span>
        )}
        {sourceText ? (
          <span className={styles.source}>
            {t('plugin_store.source_name', { source: sourceText })}
          </span>
        ) : null}
      </div>
    </div>
  );

  let body: ReactNode;
  let footer: ReactNode;

  if (step === 1) {
    body = identity;
    footer = (
      <Button variant="secondary" onClick={() => setStep(2)}>
        {t('plugin_store.gate_step1_action')}
      </Button>
    );
  } else if (step === 2) {
    body = (
      <>
        {identity}
        <p className={styles.warning}>{t('plugin_store.gate_untrusted_alert')}</p>
        <ul className={styles.effects}>
          <li>{t('plugin_store.gate_effect_runs_code')}</li>
          <li>{t('plugin_store.gate_effect_no_review')}</li>
          <li>{t('plugin_store.gate_effect_restart')}</li>
        </ul>
      </>
    );
    footer = (
      <Button variant="secondary" onClick={() => setStep(3)}>
        {t('plugin_store.gate_step2_action')}
      </Button>
    );
  } else {
    body = (
      <>
        {identity}
        <div>
          <label className={styles.confirmPrompt} htmlFor="plugin-gate-confirm">
            {t('plugin_store.gate_step3_prompt', { token })}
          </label>
          <Input
            id="plugin-gate-confirm"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            disabled={installing}
            aria-label={t('plugin_store.gate_step3_prompt', { token })}
          />
        </div>
      </>
    );
    footer = (
      <Button
        variant="danger"
        onClick={handleFinalConfirm}
        disabled={!tokenMatches || installing}
        loading={installing}
      >
        {t('plugin_store.gate_step3_action')}
      </Button>
    );
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={t(isUpdate ? 'plugin_store.gate_title_update' : 'plugin_store.gate_title', {
        name: title,
      })}
      closeDisabled={installing}
      footer={footer}
    >
      <div className={styles.body}>{body}</div>
    </Modal>
  );
}
