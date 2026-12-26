import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertTitle } from '@/components/ayane/alert';
import { Field, FieldGroup, FieldLabel } from '@/components/ayane/field';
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
import { PluginLogo } from './PluginLogo';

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
    <div className="flex items-center gap-3">
      <PluginLogo key={logo} src={logo} />
      <div className="flex min-w-0 flex-col gap-0.5">
        {repositoryURL ? (
          <a
            className="font-mono text-sm wrap-anywhere text-brand-hi underline-offset-4 hover:underline pointer-coarse:py-2.5"
            href={repositoryURL}
            target="_blank"
            rel="noreferrer"
            title={t('plugin_store.open_repository')}
          >
            {repoLabel}
          </a>
        ) : (
          <span className="font-mono text-sm wrap-anywhere text-fg-1">{repoLabel}</span>
        )}
        {sourceText ? (
          <span className="text-xs wrap-anywhere text-fg-3">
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
        <Alert variant="warn" role="note">
          <AlertTitle>{t('plugin_store.gate_untrusted_alert')}</AlertTitle>
        </Alert>
        <ul className="flex list-disc flex-col gap-2 pl-4.5 text-fg-2">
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
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="plugin-gate-confirm" className="wrap-anywhere">
              {t('plugin_store.gate_step3_prompt', { token })}
            </FieldLabel>
            <Input
              id="plugin-gate-confirm"
              autoFocus
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              disabled={installing}
              aria-label={t('plugin_store.gate_step3_prompt', { token })}
            />
          </Field>
        </FieldGroup>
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
      <div className="flex flex-col gap-4">{body}</div>
    </Modal>
  );
}
