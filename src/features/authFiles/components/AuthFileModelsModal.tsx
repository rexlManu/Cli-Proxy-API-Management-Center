import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ayane/badge';
import { Spinner } from '@/components/ayane/spinner';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ayane/empty-state';
import type { AuthFileModelItem } from '@/features/authFiles/constants';
import { isModelExcluded } from '@/features/authFiles/constants';

export type AuthFileModelsModalProps = {
  open: boolean;
  fileName: string;
  fileType: string;
  loading: boolean;
  error: 'unsupported' | null;
  models: AuthFileModelItem[];
  excluded: Record<string, string[]>;
  onClose: () => void;
  onCopyText: (text: string) => void;
};

export function AuthFileModelsModal(props: AuthFileModelsModalProps) {
  const { t } = useTranslation();
  const { open, fileName, fileType, loading, error, models, excluded, onClose, onCopyText } = props;

  return (
    <Modal open={open} onClose={onClose} title={t('auth_files.models_title')}>
      <p className="mb-3 text-xs wrap-anywhere text-fg-3">{fileName}</p>
      {loading ? (
        <p role="status" className="flex items-center gap-2 text-fg-3">
          <Spinner size="sm" aria-hidden />
          {t('auth_files.models_loading')}
        </p>
      ) : error === 'unsupported' ? (
        <EmptyState
          bare
          title={t('auth_files.models_unsupported')}
          description={t('auth_files.models_unsupported_desc')}
        />
      ) : models.length === 0 ? (
        <EmptyState
          bare
          title={t('auth_files.models_empty')}
          description={t('auth_files.models_empty_desc')}
        />
      ) : (
        <ul className="-mx-2 flex flex-col">
          {models.map((model) => {
            const excludedModel = isModelExcluded(model.id, fileType, excluded);
            return (
              <li key={model.id}>
                <button
                  type="button"
                  className="flex min-h-9 w-full items-center gap-3 rounded-sm px-2 py-1.5 text-left hover:bg-glint pointer-coarse:min-h-10"
                  onClick={() => onCopyText(model.id)}
                  title={t(excludedModel ? 'auth_files.models_excluded_hint' : 'common.copy')}
                >
                  <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                    <span
                      data-excluded={excludedModel || undefined}
                      className="font-mono wrap-anywhere text-fg-1 data-excluded:text-fg-3 data-excluded:line-through"
                    >
                      {model.id}
                    </span>
                    {model.display_name && model.display_name !== model.id && (
                      <span className="text-xs text-fg-3">{model.display_name}</span>
                    )}
                  </span>
                  {excludedModel && <Badge>{t('auth_files.models_excluded_badge')}</Badge>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
