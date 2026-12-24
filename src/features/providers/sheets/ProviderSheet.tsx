import { useCallback, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import type { ProviderRecentUsageMap } from '@/components/providers/utils';
import { useNotificationStore } from '@/stores';
import { ProviderPicker } from '../components/ProviderPicker';
import { PROVIDER_DESCRIPTORS } from '../descriptors';
import { allKimiProtocolsBlocked } from '../kimiBundle';
import type { NativeConnectionFormOutput } from '../nativeConnectionForm';
import { isNativeFamily } from '../nativeSections';
import type { ProviderEntry } from '../resourceView';
import type { ProviderBrand, ProviderEntryFormInput } from '../types';
import type { UseProviderWorkbenchResult } from '../useProviderWorkbench';
import { EntryDetails } from './EntryDetails';
import { BaseProviderForm } from './forms/BaseProviderForm';
import { KimiProviderForm } from './forms/KimiProviderForm';

export interface ProviderSheetState {
  open: boolean;
  mode: 'pick' | 'detail' | 'create' | 'edit';
  brand: ProviderBrand;
  /** Set for "detail" and "edit". */
  entry?: ProviderEntry;
  /** A create form opened from the picker returns to it on cancel. */
  fromPicker?: boolean;
}

interface ProviderSheetProps {
  state: ProviderSheetState;
  onClose: () => void;
  onEdit: () => void;
  onPick: (brand: ProviderBrand) => void;
  onBackToPicker: () => void;
  onSaved: () => void;
  workbench: UseProviderWorkbenchResult;
  mutationDisabled: boolean;
  usageByProvider: ProviderRecentUsageMap;
}

export function ProviderSheet({
  state,
  onClose,
  onEdit,
  onPick,
  onBackToPicker,
  onSaved,
  workbench,
  mutationDisabled,
  usageByProvider,
}: ProviderSheetProps) {
  const { t } = useTranslation();
  const showConfirmation = useNotificationStore((store) => store.showConfirmation);
  const formId = useId();
  const [submitting, setSubmitting] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const { brand, entry, mode } = state;
  const viewKey = `${brand}:${entry?.id ?? 'new'}:${mode}`;

  // The next form mounts fresh and reports its own state.
  useEffect(() => {
    setIsDirty(false);
  }, [viewKey, state.open]);

  const isForm = mode === 'create' || mode === 'edit';
  const formMutating = submitting || mutationDisabled;
  const ambiguousProtocols = workbench.snapshot?.groups.find(
    (group) => group.id === 'kimi'
  )?.ambiguousProtocols;
  const blocked = brand === 'kimi' && allKimiProtocolsBlocked(ambiguousProtocols);
  const submitDisabled = blocked || formMutating || (mode === 'edit' && !isDirty);

  const confirmDiscardIfDirty = useCallback((): Promise<boolean> => {
    if (!isForm || !isDirty || submitting) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      showConfirmation({
        title: t('providersPage.unsavedChanges.title'),
        message: t('providersPage.unsavedChanges.message'),
        variant: 'danger',
        confirmText: t('providersPage.unsavedChanges.discard'),
        cancelText: t('providersPage.unsavedChanges.keepEditing'),
        onConfirm: () => resolve(true),
        onCancel: () => resolve(false),
      });
    });
  }, [isDirty, isForm, showConfirmation, submitting, t]);

  const backToPicker = mode === 'create' && state.fromPicker ? onBackToPicker : undefined;
  const handleCancel = async () => {
    if (await confirmDiscardIfDirty()) (backToPicker ?? onClose)();
  };

  const submit = async (write: () => Promise<void>) => {
    if (submitDisabled) return;
    setSubmitting(true);
    try {
      await write();
      onSaved();
    } finally {
      setSubmitting(false);
    }
  };

  const typeName = t(`providersPage.providerNames.${brand}`);
  const title =
    mode === 'pick'
      ? t('providersPage.actions.addProvider')
      : mode === 'create'
        ? t('providersPage.actions.addType', { provider: typeName })
        : entry?.title;

  const renderForm = () => {
    if (mode !== 'create' && mode !== 'edit') return null;
    const common = {
      mode,
      formId,
      mutating: formMutating,
      onDirtyChange: setIsDirty,
    };
    if (isNativeFamily(brand)) {
      return (
        <BaseProviderForm
          key={viewKey}
          {...common}
          brand={brand}
          resource={null}
          nativeSection={entry?.section}
          onNativeSubmit={(draft: NativeConnectionFormOutput) =>
            submit(() => workbench.saveNativeConnection(brand, entry?.section, draft))
          }
        />
      );
    }
    const resource = entry?.resource ?? null;
    const onSubmit = (input: ProviderEntryFormInput) =>
      submit(() =>
        resource
          ? workbench.updateProvider(resource, input)
          : workbench.createProvider(brand, input)
      );
    return brand === 'kimi' ? (
      <KimiProviderForm
        key={viewKey}
        {...common}
        resource={resource}
        ambiguousProtocols={ambiguousProtocols}
        onSubmit={onSubmit}
      />
    ) : (
      <BaseProviderForm
        key={viewKey}
        {...common}
        brand={brand}
        resource={resource}
        onSubmit={onSubmit}
      />
    );
  };

  const footer = isForm ? (
    <>
      <Button variant="secondary" onClick={() => void handleCancel()} disabled={submitting}>
        {backToPicker ? t('common.back') : t('common.cancel')}
      </Button>
      <Button type="submit" form={formId} disabled={submitDisabled} loading={submitting}>
        {t('common.save')}
      </Button>
    </>
  ) : mode === 'detail' ? (
    <Button onClick={onEdit} disabled={mutationDisabled}>
      {t('common.edit')}
    </Button>
  ) : undefined;

  return (
    <Sheet
      open={state.open}
      viewKey={viewKey}
      onClose={onClose}
      size={PROVIDER_DESCRIPTORS[brand].sheetSize}
      title={title}
      description={entry && entry.title !== typeName ? typeName : undefined}
      footer={footer}
      closeDisabled={submitting}
      confirmClose={confirmDiscardIfDirty}
    >
      {mode === 'pick' && <ProviderPicker onPick={onPick} />}
      {mode === 'detail' && entry && (
        <EntryDetails entry={entry} usageByProvider={usageByProvider} />
      )}
      {renderForm()}
    </Sheet>
  );
}
