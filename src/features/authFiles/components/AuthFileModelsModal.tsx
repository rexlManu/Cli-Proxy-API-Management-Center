import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ayane/empty-state';
import type { AuthFileModelItem } from '@/features/authFiles/constants';
import { isModelExcluded } from '@/features/authFiles/constants';
import styles from './AuthFileModelsModal.module.scss';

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
      <p className={styles.file}>{fileName}</p>
      {loading ? (
        <div className="hint">{t('auth_files.models_loading')}</div>
      ) : error === 'unsupported' ? (
        <EmptyState
          title={t('auth_files.models_unsupported')}
          description={t('auth_files.models_unsupported_desc')}
        />
      ) : models.length === 0 ? (
        <EmptyState
          title={t('auth_files.models_empty')}
          description={t('auth_files.models_empty_desc')}
        />
      ) : (
        <div className={styles.list}>
          {models.map((model) => {
            const excludedModel = isModelExcluded(model.id, fileType, excluded);
            return (
              <button
                key={model.id}
                type="button"
                className={`${styles.item} ${excludedModel ? styles.itemExcluded : ''}`}
                onClick={() => onCopyText(model.id)}
                title={t(excludedModel ? 'auth_files.models_excluded_hint' : 'common.copy')}
              >
                <span className={styles.modelId}>{model.id}</span>
                {model.display_name && model.display_name !== model.id && (
                  <span className={styles.modelDisplayName}>{model.display_name}</span>
                )}
                {excludedModel && (
                  <span className={styles.excluded}>{t('auth_files.models_excluded_badge')}</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
