import { useState, type ChangeEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldError, FieldGroup } from '@/components/ayane/field';
import { Skeleton } from '@/components/ayane/skeleton';
import { Textarea } from '@/components/ayane/textarea';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { FieldLabel } from '@/components/ui/FieldLabel';
import type { PluginConfigField, PluginListEntry } from '@/types';
import {
  normalizePluginConfigFieldType,
  type PluginConfigDraft,
  type PluginDraftValue,
} from '../pluginConfigDraft';
import { getPluginTitle } from '../pluginResources';

type DraftUpdater = (current: PluginConfigDraft) => PluginConfigDraft;

interface PluginConfigDialogProps {
  plugin: PluginListEntry | null;
  draft: PluginConfigDraft | null;
  saving: boolean;
  onClose: () => void;
  onSave: () => void;
  onDraftChange: (updater: DraftUpdater) => void;
}

const setFieldValue =
  (fieldName: string, value: PluginDraftValue): DraftUpdater =>
  (current) => ({
    ...current,
    values: { ...current.values, [fieldName]: value },
    errors: { ...current.errors, [fieldName]: '' },
    touchedFields: { ...current.touchedFields, [fieldName]: true },
  });

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-0.5 md:grid-cols-[minmax(96px,auto)_minmax(0,1fr)]">
      <dt className="text-fg-3">{label}</dt>
      <dd className="min-w-0 wrap-anywhere">{children}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line pt-4">
      <h3 className="text-base font-semibold text-fg-1">{title}</h3>
      {children}
    </section>
  );
}

/**
 * Field name with its declared description in an InfoTip, the same way the config page explains
 * settings. The description is also kept in a hidden element (`${id}-desc`) so the control can
 * point at it with aria-describedby.
 */
const fieldLabel = (id: string, label: string, description: string | undefined) => (
  <FieldLabel htmlFor={id} label={label} hint={description} hintId={`${id}-desc`} />
);

const describedBy = (id: string, description: string | undefined) =>
  description ? `${id}-desc` : undefined;

function ConfigSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      {['a', 'b', 'c', 'd'].map((key) => (
        <Skeleton key={key} className="h-8" />
      ))}
    </div>
  );
}

export function PluginConfigDialog({
  plugin,
  draft,
  saving,
  onClose,
  onSave,
  onDraftChange,
}: PluginConfigDialogProps) {
  const { t } = useTranslation();

  // Keep the last plugin and draft so the content stays put while the dialog fades out.
  const [retained, setRetained] = useState({ plugin, draft });
  if (plugin && (plugin !== retained.plugin || draft !== retained.draft)) {
    setRetained({ plugin, draft });
  }
  const shownPlugin = plugin ?? retained.plugin;
  const shownDraft = plugin ? draft : retained.draft;

  const handleTextChange =
    (fieldName: string) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onDraftChange(setFieldValue(fieldName, event.target.value));

  const renderBooleanRow = (
    id: string,
    label: string,
    description: string | undefined,
    checked: boolean,
    onChange: (value: boolean) => void
  ) => (
    <Field key={id} orientation="horizontal" className="min-h-8 justify-between gap-4">
      {fieldLabel(id, label, description)}
      <ToggleSwitch
        id={id}
        checked={checked}
        onChange={onChange}
        ariaDescribedBy={describedBy(id, description)}
      />
    </Field>
  );

  const renderFieldEditor = (field: PluginConfigField, currentDraft: PluginConfigDraft) => {
    const fieldId = `plugin-field-${field.name}`;
    const fieldType = normalizePluginConfigFieldType(field);
    const value = currentDraft.values[field.name];
    const textValue = typeof value === 'string' ? value : '';
    const errorText = currentDraft.errors[field.name];

    if (fieldType === 'boolean') {
      return renderBooleanRow(fieldId, field.name, field.description, value === true, (next) =>
        onDraftChange(setFieldValue(field.name, next))
      );
    }

    if (fieldType === 'enum' && field.enumValues.length > 0) {
      return (
        <Field key={field.name}>
          {fieldLabel(fieldId, field.name, field.description)}
          <Select
            id={fieldId}
            value={textValue}
            options={field.enumValues.map((item) => ({ value: item, label: item }))}
            onChange={(next) => onDraftChange(setFieldValue(field.name, next))}
            placeholder={t('plugin_management.select_placeholder')}
            ariaDescribedBy={describedBy(fieldId, field.description)}
            ariaInvalid={errorText ? true : undefined}
          />
          <FieldError>{errorText}</FieldError>
        </Field>
      );
    }

    if (fieldType === 'array' || fieldType === 'object') {
      return (
        <Field key={field.name}>
          {fieldLabel(fieldId, field.name, field.description)}
          <div className="font-mono">
            <Textarea
              id={fieldId}
              className="min-h-28"
              value={textValue}
              onChange={handleTextChange(field.name)}
              placeholder={fieldType === 'array' ? '[]' : '{}'}
              spellCheck={false}
              aria-invalid={errorText ? true : undefined}
              aria-describedby={describedBy(fieldId, field.description)}
            />
          </div>
          <FieldError>{errorText}</FieldError>
        </Field>
      );
    }

    return (
      <Input
        key={field.name}
        id={fieldId}
        label={field.name}
        value={textValue}
        onChange={handleTextChange(field.name)}
        inputMode={fieldType === 'integer' || fieldType === 'number' ? 'decimal' : undefined}
        hint={field.description || undefined}
        error={errorText || undefined}
      />
    );
  };

  const renderDetails = (current: PluginListEntry) => {
    const github = current.metadata?.githubRepository.trim();
    if (!current.path && !github && current.registered) return null;
    return (
      <Section title={t('plugin_management.details_title')}>
        <dl className="flex flex-col gap-2 text-xs">
          {!current.registered ? (
            <DetailRow label={t('plugin_management.detail_runtime')}>
              {t('plugin_management.not_registered')}
            </DetailRow>
          ) : null}
          {current.path ? (
            <DetailRow label={t('plugin_management.detail_path')}>
              <span className="font-mono">{current.path}</span>
            </DetailRow>
          ) : null}
          {current.supportsOAuth ? (
            <DetailRow label={t('plugin_management.oauth')}>
              {t('plugin_management.oauth_supported')}
            </DetailRow>
          ) : null}
          {github ? (
            <DetailRow label={t('plugin_management.detail_repository')}>
              <a
                className="text-brand-hi underline-offset-4 hover:underline pointer-coarse:py-2.5"
                href={github}
                target="_blank"
                rel="noreferrer"
              >
                {github.replace(/^https?:\/\/(www\.)?/i, '')}
              </a>
            </DetailRow>
          ) : null}
        </dl>
      </Section>
    );
  };

  const renderForm = (current: PluginListEntry, currentDraft: PluginConfigDraft) => (
    <>
      <FieldGroup>
        {renderBooleanRow(
          'plugin-config-enabled',
          t('plugin_management.enabled'),
          t('plugin_management.enabled_hint'),
          currentDraft.enabled,
          (enabled) =>
            onDraftChange((draftValue) => ({ ...draftValue, enabled, enabledTouched: true }))
        )}
        <Input
          id="plugin-config-priority"
          label={t('plugin_management.priority')}
          value={currentDraft.priority}
          onChange={(event) => {
            const value = event.target.value;
            onDraftChange((draftValue) => ({
              ...draftValue,
              priority: value,
              errors: { ...draftValue.errors, priority: '' },
              priorityTouched: true,
            }));
          }}
          inputMode="numeric"
          error={currentDraft.errors.priority || undefined}
        />
      </FieldGroup>

      <Section title={t('plugin_management.config_fields')}>
        {current.configFields.length > 0 ? (
          <FieldGroup>
            {current.configFields.map((field) => renderFieldEditor(field, currentDraft))}
          </FieldGroup>
        ) : (
          <p className="text-fg-3">{t('plugin_management.no_config_fields')}</p>
        )}
      </Section>
    </>
  );

  return (
    <Modal
      open={Boolean(plugin)}
      onClose={onClose}
      width={760}
      title={
        shownPlugin
          ? t('plugin_management.config_title', { name: getPluginTitle(shownPlugin) })
          : t('plugin_management.edit_config')
      }
      description={
        shownPlugin ? <span className="font-mono wrap-anywhere">{shownPlugin.id}</span> : null
      }
      closeDisabled={saving}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button onClick={onSave} loading={saving} disabled={!shownDraft}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      {shownPlugin ? (
        <div className="flex flex-col gap-5 wrap-anywhere" aria-busy={!shownDraft}>
          {shownDraft ? renderForm(shownPlugin, shownDraft) : <ConfigSkeleton />}
          {renderDetails(shownPlugin)}
        </div>
      ) : null}
    </Modal>
  );
}
