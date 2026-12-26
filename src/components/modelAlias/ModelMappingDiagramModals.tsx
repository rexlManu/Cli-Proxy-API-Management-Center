import type { KeyboardEvent } from 'react';
import type { TFunction } from 'i18next';
import { ArrowRightIcon } from 'lucide-react';
import { Button as AyaneButton } from '@/components/ayane/button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { IconTrash2 } from '@/components/ui/icons';
import type { AliasNode, SourceNode } from './ModelMappingDiagramTypes';

interface RenameAliasModalProps {
  open: boolean;
  t: TFunction;
  value: string;
  error: string;
  onChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}

export function RenameAliasModal({
  open,
  t,
  value,
  error,
  onChange,
  onClose,
  onSubmit,
}: RenameAliasModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('oauth_model_alias.diagram_rename_alias_title')}
      width={400}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={onSubmit}>{t('oauth_model_alias.diagram_rename_btn')}</Button>
        </>
      }
    >
      <Input
        label={t('oauth_model_alias.diagram_rename_alias_label')}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          if (e.key === 'Enter') onSubmit();
        }}
        error={error}
        placeholder={t('oauth_model_alias.diagram_rename_placeholder')}
        autoFocus
      />
    </Modal>
  );
}

interface AddAliasModalProps {
  open: boolean;
  t: TFunction;
  value: string;
  error: string;
  onChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}

export function AddAliasModal({
  open,
  t,
  value,
  error,
  onChange,
  onClose,
  onSubmit,
}: AddAliasModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('oauth_model_alias.diagram_add_alias_title')}
      width={400}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={onSubmit}>{t('oauth_model_alias.diagram_add_btn')}</Button>
        </>
      }
    >
      <Input
        label={t('oauth_model_alias.diagram_add_alias_label')}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          if (e.key === 'Enter') onSubmit();
        }}
        error={error}
        placeholder={t('oauth_model_alias.diagram_add_placeholder')}
        autoFocus
      />
    </Modal>
  );
}

interface SettingsAliasModalProps {
  open: boolean;
  t: TFunction;
  alias: string | null;
  aliasNodes: AliasNode[];
  onClose: () => void;
  onToggleFork: (provider: string, sourceModel: string, alias: string, fork: boolean) => void;
  onUnlink: (provider: string, sourceModel: string, alias: string) => void;
}

export function SettingsAliasModal({
  open,
  t,
  alias,
  aliasNodes,
  onClose,
  onToggleFork,
  onUnlink,
}: SettingsAliasModalProps) {
  const sources = aliasNodes.find((node) => node.alias === alias)?.sources ?? [];
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('oauth_model_alias.diagram_settings_title', { alias: alias ?? '' })}
      width={640}
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
    >
      <LinkList
        t={t}
        links={sources.map((source) => ({
          source,
          alias: alias ?? '',
          fork: source.aliases.some((entry) => entry.alias === alias && entry.fork),
        }))}
        onToggleFork={onToggleFork}
        onUnlink={onUnlink}
      />
    </Modal>
  );
}

interface SettingsSourceModalProps {
  open: boolean;
  t: TFunction;
  source: SourceNode | null;
  onClose: () => void;
  onToggleFork: (provider: string, sourceModel: string, alias: string, fork: boolean) => void;
  onUnlink: (provider: string, sourceModel: string, alias: string) => void;
}

export function SettingsSourceModal({
  open,
  t,
  source,
  onClose,
  onToggleFork,
  onUnlink,
}: SettingsSourceModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('oauth_model_alias.diagram_settings_source_title')}
      width={640}
      footer={
        <Button variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
    >
      {source ? (
        <LinkList
          t={t}
          links={source.aliases.map((entry) => ({ source, ...entry }))}
          onToggleFork={onToggleFork}
          onUnlink={onUnlink}
        />
      ) : null}
    </Modal>
  );
}

type LinkActions = Pick<SettingsAliasModalProps, 't' | 'onToggleFork' | 'onUnlink'>;

/** The links of one alias or one source model, each with its options. */
function LinkList({
  t,
  links,
  onToggleFork,
  onUnlink,
}: LinkActions & { links: { source: SourceNode; alias: string; fork: boolean }[] }) {
  if (links.length === 0) {
    return <p className="text-fg-3">{t('oauth_model_alias.diagram_settings_empty')}</p>;
  }
  return (
    <ul className="divide-y divide-line">
      {links.map(({ source, alias, fork }) => {
        const unlinkLabel = t('oauth_model_alias.diagram_delete_link', {
          provider: source.provider,
          name: source.name,
        });
        return (
          <li
            key={`${source.id}-${alias}`}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5"
          >
            <span className="flex min-w-0 flex-1 basis-60 items-center gap-2 font-mono text-xs text-fg-1">
              <span className="min-w-0 wrap-anywhere">{source.name}</span>
              <ArrowRightIcon className="size-3.5 shrink-0 text-fg-3" aria-hidden />
              <span className="min-w-0 wrap-anywhere">{alias}</span>
            </span>
            <span className="flex items-center gap-2">
              <ToggleSwitch
                checked={fork}
                onChange={(value) => onToggleFork(source.provider, source.name, alias, value)}
                ariaLabel={t('oauth_model_alias.alias_fork_label')}
                label={t('oauth_model_alias.alias_fork_label')}
                labelPosition="left"
              />
              <AyaneButton
                variant="ghost"
                size="icon"
                onClick={() => onUnlink(source.provider, source.name, alias)}
                aria-label={unlinkLabel}
                title={unlinkLabel}
              >
                <IconTrash2 />
              </AyaneButton>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
