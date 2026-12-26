import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ayane/card';
import { Skeleton } from '@/components/ayane/skeleton';
import { SegmentedControl, type SegmentOption } from '@/components/ayane/toggle-group';
import { LoadError } from '@/components/ui/LoadError';
import { PageHeader } from '@/components/ui/PageHeader';
import { usePageTransitionLayer } from '@/components/common/PageTransitionLayer';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';
import { useVisualConfig } from '@/hooks/useVisualConfig';
import { configDraftErrorMessage } from './configDraftError';
import { useAuthStore, useNotificationStore, useThemeStore } from '@/stores';
import {
  CONFIG_MODE_STORAGE_KEY,
  CONFIG_SECTION_STORAGE_KEY,
  LEGACY_EDITOR_MODE_STORAGE_KEY,
  configPanelDomId,
  configTabDomId,
  type ConfigEditorMode,
  type ConfigTabId,
} from './constants';
import {
  countSectionErrors,
  readSavedMode,
  readSavedSection,
  resolveDirtyTabs,
  resolveFieldEntries,
  resolveStatus,
  summarizeNames,
} from './uiState';
import { findConfigFieldById, type ConfigFieldSearchEntry } from './searchIndex';
import {
  blockingVisualParseError,
  shouldReloadVisualDraft,
  useConfigDocument,
} from './hooks/useConfigDocument';
import { useFieldJump } from './hooks/useFieldJump';
import { useSourceSearch } from './hooks/useSourceSearch';
import { ConfigSearch } from './components/ConfigSearch';
import { DiffModal } from './components/DiffModal';
import { FloatingSaveBar } from './components/FloatingSaveBar';
import { SectionNav } from './components/SectionNav';
import { SourcePanel, SourceSearchBar } from './components/SourcePanel';
import { SectionAdvanced } from './components/sections/SectionAdvanced';
import { SectionCommon } from './components/sections/SectionCommon';
import { SectionConnectivity } from './components/sections/SectionConnectivity';
import { SectionLogging } from './components/sections/SectionLogging';
import { SectionNetwork } from './components/sections/SectionNetwork';
import { SectionPayload } from './components/sections/SectionPayload';
import { SectionStreaming } from './components/sections/SectionStreaming';

const SKELETON_ROWS = 6;

export function ConfigPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedFieldEntry = useMemo(() => {
    const fieldId = new URLSearchParams(location.search).get('field');
    return findConfigFieldById(fieldId);
  }, [location.search]);
  const pageTransitionLayer = usePageTransitionLayer();
  const isCurrentLayer = pageTransitionLayer ? pageTransitionLayer.isCurrentLayer : true;
  const showNotification = useNotificationStore((state) => state.showNotification);
  const connectionStatus = useAuthStore((state) => state.connectionStatus);
  const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
  const isMobile = useMediaQuery('(max-width: 767px)');

  const {
    visualValues,
    visualDirty,
    visualDirtyFields,
    visualParseError,
    visualValidationErrors,
    visualHasPayloadValidationErrors,
    loadVisualValuesFromYaml,
    rebaseVisualValuesFromYaml,
    applyVisualChangesToYaml,
    setVisualValues,
  } = useVisualConfig();

  const [mode, setMode] = useState<ConfigEditorMode>(() =>
    requestedFieldEntry ? 'visual' : readSavedMode(localStorage.getItem(CONFIG_MODE_STORAGE_KEY))
  );
  const [activeSection, setActiveSection] = useState<ConfigTabId>(
    () =>
      requestedFieldEntry?.sectionId ??
      readSavedSection(localStorage.getItem(CONFIG_SECTION_STORAGE_KEY))
  );
  const handledRequestedFieldRef = useRef<string | null>(null);
  // 旧「简单/完整」双模式已退役，清掉遗留的持久化键。
  useEffect(() => {
    localStorage.removeItem(LEGACY_EDITOR_MODE_STORAGE_KEY);
  }, []);

  const doc = useConfigDocument({
    mode,
    visualDirty,
    visualParseError,
    loadVisualValuesFromYaml,
    rebaseVisualValuesFromYaml,
    applyVisualChangesToYaml,
  });
  const sourceSearch = useSourceSearch();
  // The refresh action in the sidebar reloads this page too; with a draft it asks first.
  useHeaderRefresh(doc.handleReload);

  const disableControls = connectionStatus !== 'connected';
  const blockingParseError = blockingVisualParseError(mode, doc.sourceDirty, visualParseError);
  const hasVisualValidationErrors =
    mode === 'visual' &&
    (Object.values(visualValidationErrors).some(Boolean) || visualHasPayloadValidationErrors);

  const unsavedChangesDialog = useMemo(
    () => ({
      title: t('common.unsaved_changes_title'),
      message: t('common.unsaved_changes_message'),
      confirmText: t('common.leave'),
      cancelText: t('common.cancel'),
    }),
    [t]
  );

  useUnsavedChangesGuard({
    enabled: isCurrentLayer,
    shouldBlock: doc.isDirty,
    dialog: unsavedChangesDialog,
  });

  // YAML 解析失败：切换到源码模式；修复后仍可重试进入可视化模式。
  useEffect(() => {
    if (mode !== 'visual' || !visualParseError) return;

    setMode('source');
    localStorage.setItem(CONFIG_MODE_STORAGE_KEY, 'source');
    showNotification(
      t('config_management.visual_mode_unavailable_detail', { message: visualParseError }),
      'error'
    );
  }, [mode, showNotification, t, visualParseError]);

  // 可视化 ↔ 源码切换的 dirty 交接：
  // → 源码：物化可视化脏字段供查看，但不把同步动作记作用户源码编辑；
  // → 可视化：源码草稿必须先保存或放弃；纯查看源码往返保留字段级 dirty。
  const handleModeChange = useCallback(
    (nextMode: ConfigEditorMode) => {
      if (nextMode === mode) return;
      if (nextMode === 'visual' && doc.sourceDirty) {
        showNotification(t('config_management.source_changes_before_visual'), 'warning');
        return;
      }

      if (nextMode === 'source') {
        if (visualDirty) {
          // content may be an earlier local source preview, not a server readback.
          try {
            const nextContent = applyVisualChangesToYaml(doc.content, 'draft');
            if (nextContent !== doc.content) doc.syncContentFromVisual(nextContent);
          } catch (error) {
            showNotification(configDraftErrorMessage(t, error), 'error');
            return;
          }
        }
      } else if (shouldReloadVisualDraft(doc.sourceDirty, visualParseError)) {
        const result = loadVisualValuesFromYaml(doc.content);
        if (!result.ok) {
          showNotification(
            t('config_management.visual_mode_unavailable_detail', { message: result.error }),
            'error'
          );
          return;
        }
      }

      setMode(nextMode);
      localStorage.setItem(CONFIG_MODE_STORAGE_KEY, nextMode);
    },
    [
      applyVisualChangesToYaml,
      doc,
      loadVisualValuesFromYaml,
      mode,
      showNotification,
      t,
      visualDirty,
      visualParseError,
    ]
  );

  const handleSectionChange = useCallback((sectionId: ConfigTabId) => {
    setActiveSection(sectionId);
    localStorage.setItem(CONFIG_SECTION_STORAGE_KEY, sectionId);
  }, []);

  const { jumpToField } = useFieldJump({
    values: visualValues,
    setActiveSection: handleSectionChange,
  });

  useEffect(() => {
    if (!requestedFieldEntry) {
      // The query is cleared after each jump, so the same field can be requested again.
      handledRequestedFieldRef.current = null;
      return;
    }
    if (handledRequestedFieldRef.current === requestedFieldEntry.fieldId) return;

    handledRequestedFieldRef.current = requestedFieldEntry.fieldId;
    // The handler saves the mode itself, unless unsaved source edits block the switch.
    if (mode === 'visual') localStorage.setItem(CONFIG_MODE_STORAGE_KEY, 'visual');
    else handleModeChange('visual');
    jumpToField(requestedFieldEntry);

    const nextSearchParams = new URLSearchParams(location.search);
    nextSearchParams.delete('field');
    const nextSearch = nextSearchParams.toString();
    void navigate(
      {
        pathname: location.pathname,
        search: nextSearch ? `?${nextSearch}` : '',
        hash: location.hash,
      },
      { replace: true }
    );
  }, [
    handleModeChange,
    jumpToField,
    location.hash,
    location.pathname,
    location.search,
    mode,
    navigate,
    requestedFieldEntry,
  ]);

  const errorCounts = useMemo(
    () => countSectionErrors(visualValidationErrors, visualHasPayloadValidationErrors),
    [visualHasPayloadValidationErrors, visualValidationErrors]
  );
  const dirtyTabs = useMemo(() => resolveDirtyTabs(visualDirtyFields), [visualDirtyFields]);
  const status = resolveStatus({
    disconnected: disableControls,
    loading: doc.loading,
    loadFailed: Boolean(doc.error),
    yamlError: Boolean(blockingParseError),
    validationBlocked: hasVisualValidationErrors,
    saving: doc.saving,
    dirty: doc.isDirty,
  });

  const fieldName = (entry: ConfigFieldSearchEntry) =>
    entry.qualifierKey ? `${t(entry.qualifierKey)}: ${t(entry.labelKey)}` : t(entry.labelKey);
  const invalidNames = [
    ...resolveFieldEntries(
      Object.entries(visualValidationErrors).flatMap(([key, error]) => (error ? [key] : []))
    ).map(fieldName),
    ...(visualHasPayloadValidationErrors
      ? [t('config_management.visual.sections.payload.title')]
      : []),
  ];
  // The save bar says what changed, or what has to be fixed before it can save.
  const saveBarText = () => {
    if (doc.recoveryRequired) return t('config_management.precise_save_recovery_required');
    if (status.key === 'validation_blocked') {
      return t('config_management.fix_before_saving', { fields: summarizeNames(invalidNames) });
    }
    if (status.key !== 'dirty') return t(status.labelKey);
    if (doc.sourceDirty) return t('config_management.meta_dirty_source');
    return t('config_management.unsaved_fields', {
      fields: summarizeNames(resolveFieldEntries(visualDirtyFields).map(fieldName)),
    });
  };

  const saveDisabled =
    disableControls ||
    doc.loading ||
    doc.saving ||
    !doc.isDirty ||
    doc.diffModalOpen ||
    Boolean(blockingParseError) ||
    hasVisualValidationErrors;

  const sectionProps = {
    values: visualValues,
    validationErrors: visualValidationErrors,
    disabled:
      disableControls || doc.loading || doc.saving || doc.diffModalOpen || doc.recoveryRequired,
    onChange: setVisualValues,
  };

  const renderActiveSection = () => {
    switch (activeSection) {
      case 'common':
        return <SectionCommon {...sectionProps} />;
      case 'connectivity':
        return <SectionConnectivity {...sectionProps} />;
      case 'network':
        return <SectionNetwork {...sectionProps} />;
      case 'logging':
        return <SectionLogging {...sectionProps} />;
      case 'streaming':
        return <SectionStreaming {...sectionProps} />;
      case 'advanced':
        return <SectionAdvanced {...sectionProps} />;
      case 'payload':
        return <SectionPayload {...sectionProps} />;
    }
  };

  const modeOptions: SegmentOption<ConfigEditorMode>[] = [
    { value: 'visual', label: t('config_management.mode.visual') },
    { value: 'source', label: t('config_management.mode.source') },
  ];
  const loadingFirst = doc.loading && !doc.content;
  return (
    <div className="flex flex-col gap-panels pb-(--config-action-bar-height)">
      <PageHeader
        title={t('config_management.title')}
        meta={disableControls ? <span role="status">{t(status.labelKey)}</span> : undefined}
        actions={
          <SegmentedControl
            options={modeOptions}
            value={mode}
            onValueChange={handleModeChange}
            disabled={doc.saving || doc.loading || doc.diffModalOpen || doc.recoveryRequired}
            aria-label={t('config_management.mode.label')}
          />
        }
      />

      {doc.error || blockingParseError ? (
        <LoadError
          message={
            doc.error ||
            t('config_management.visual_mode_unavailable_detail', { message: blockingParseError })
          }
          onRetry={doc.error ? doc.handleReload : undefined}
          disabled={doc.loading}
        />
      ) : null}

      {/* Without the file there is nothing to edit, and saving would write defaults. */}
      {doc.error && !doc.content ? null : (
        <>
          {mode === 'visual' ? (
            <ConfigSearch disabled={disableControls || doc.loading} onJump={jumpToField} />
          ) : (
            <SourceSearchBar search={sourceSearch} disabled={disableControls || doc.loading} />
          )}

          {mode === 'visual' ? (
            <div className="grid items-start gap-x-6 gap-y-3 md:grid-cols-[160px_minmax(0,1fr)] lg:grid-cols-[184px_minmax(0,1fr)] lg:gap-x-8">
              <SectionNav
                active={activeSection}
                errorCounts={errorCounts}
                dirtyTabs={dirtyTabs}
                compact={isMobile}
                disabled={doc.saving || doc.loading}
                onChange={handleSectionChange}
              />
              <div
                className="min-w-0"
                role={isMobile ? undefined : 'tabpanel'}
                id={configPanelDomId(activeSection)}
                aria-labelledby={isMobile ? undefined : configTabDomId(activeSection)}
                aria-busy={loadingFirst || undefined}
              >
                {loadingFirst ? <LoadingRows /> : renderActiveSection()}
              </div>
            </div>
          ) : (
            <SourcePanel
              search={sourceSearch}
              value={doc.content}
              onChange={doc.handleChange}
              theme={resolvedTheme}
              editable={!disableControls && !doc.loading && !doc.saving && !doc.diffModalOpen}
            />
          )}
        </>
      )}

      <FloatingSaveBar
        visible={isCurrentLayer && doc.isDirty}
        statusText={saveBarText()}
        statusTone={doc.recoveryRequired ? 'error' : status.tone}
        saving={doc.saving}
        saveDisabled={saveDisabled}
        discardDisabled={doc.loading || doc.saving}
        onSave={doc.handleSave}
        onDiscard={doc.handleDiscard}
      />

      <DiffModal
        open={doc.diffModalOpen}
        original={doc.serverYaml}
        modified={doc.mergedYaml}
        onConfirm={doc.handleConfirmSave}
        onCancel={doc.closeDiff}
        loading={doc.saving}
      />
    </div>
  );
}

function LoadingRows() {
  return (
    <Card className="py-0" aria-hidden="true">
      <CardContent className="divide-y divide-line px-0">
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <div key={index} className="flex min-h-11 items-center justify-between gap-6 px-4">
            <Skeleton className="h-3.5 w-1/4" />
            <Skeleton className="h-7.5 w-1/3" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
