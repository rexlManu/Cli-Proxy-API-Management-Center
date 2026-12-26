import { Fragment, useId, useRef, useState, type DragEvent } from 'react';
import { cn } from 'cn';
import { useTranslation } from 'react-i18next';
import { FieldGroup } from '@/components/ayane/field';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { IconFileText, IconUpload } from '@/components/ui/icons';
import type { VertexImportState } from '../hooks/useVertexImport';
import { DialogTitle, FlowError, FlowSuccess, type DialogHeading } from './FlowParts';

export interface VertexImportDialogProps {
  open: boolean;
  heading: DialogHeading;
  vertex: VertexImportState;
  onPickFile: (file: File | undefined) => void;
  onLocationChange: (value: string) => void;
  onImport: () => void;
  onImportAnother: () => void;
  onViewAuthFiles: () => void;
  onClose: () => void;
}

export function VertexImportDialog({
  open,
  heading,
  vertex,
  onPickFile,
  onLocationChange,
  onImport,
  onImportAnother,
  onViewAuthFiles,
  onClose,
}: VertexImportDialogProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fileHintId = useId();
  const [dragging, setDragging] = useState(false);
  const result = vertex.result;

  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDragging(false);
    onPickFile(event.dataTransfer.files?.[0]);
  };

  const resultRows = result
    ? [
        { key: 'result_project', value: result.projectId },
        { key: 'result_email', value: result.email },
        { key: 'result_location', value: result.location },
        { key: 'result_file', value: result.authFile },
      ].filter((row): row is { key: string; value: string } => Boolean(row.value))
    : [];

  return (
    <Modal open={open} onClose={onClose} width={500} title={<DialogTitle {...heading} />}>
      {result ? (
        <FlowSuccess
          title={t('vertex_import.result_title')}
          actions={
            <>
              <Button variant="secondary" onClick={onViewAuthFiles}>
                {t('auth_login.view_auth_files')}
              </Button>
              <Button onClick={onImportAnother}>{t('vertex_import.import_another')}</Button>
            </>
          }
        >
          {resultRows.length > 0 && (
            <dl className="grid w-full grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-left">
              {resultRows.map((row) => (
                <Fragment key={row.key}>
                  <dt className="text-fg-3">{t(`vertex_import.${row.key}`)}</dt>
                  <dd className="font-mono wrap-anywhere text-fg-1">{row.value}</dd>
                </Fragment>
              ))}
            </dl>
          )}
        </FlowSuccess>
      ) : (
        <FieldGroup>
          <div className="flex flex-col gap-1.5">
            {/* 同一句说明同时描述落点按钮与 InfoTip：读屏聚焦任一处都能听到 */}
            <FieldLabel
              label={t('vertex_import.file_label')}
              hint={t('vertex_import.file_hint')}
              hintId={fileHintId}
            />
            <button
              type="button"
              className="flex min-h-16 w-full items-center gap-3 rounded-sm ay-slot px-4 py-3 text-left text-fg-3 transition-colors duration-(--t-base) ease-ui hover:bg-surface-2 data-[dragging=true]:bg-brand-a08 data-[dragging=true]:shadow-focus-inset"
              data-dragging={dragging}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              aria-describedby={fileHintId}
            >
              {vertex.file ? (
                <IconFileText size={20} aria-hidden="true" />
              ) : (
                <IconUpload size={20} aria-hidden="true" />
              )}
              <span className="flex min-w-0 flex-col">
                <span className={cn('truncate text-fg-1', vertex.file && 'font-mono')}>
                  {vertex.file ? vertex.file.name : t('vertex_import.drop_hint')}
                </span>
                {vertex.file && <span className="text-xs">{t('vertex_import.choose_file')}</span>}
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(event) => {
                onPickFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </div>

          <Input
            label={t('vertex_import.location_label')}
            hint={t('vertex_import.location_hint')}
            value={vertex.location}
            onChange={(event) => onLocationChange(event.target.value)}
            placeholder={t('vertex_import.location_placeholder')}
            spellCheck={false}
          />

          {vertex.error && <FlowError>{vertex.error}</FlowError>}

          <div>
            <Button onClick={onImport} disabled={!vertex.file} loading={vertex.loading}>
              {t('vertex_import.import_button')}
            </Button>
          </div>
        </FieldGroup>
      )}
    </Modal>
  );
}
