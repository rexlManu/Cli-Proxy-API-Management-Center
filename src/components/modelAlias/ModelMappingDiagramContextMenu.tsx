import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { TFunction } from 'i18next';
import type { ContextMenuState } from './ModelMappingDiagramTypes';
import styles from './ModelMappingDiagram.module.scss';

interface DiagramContextMenuProps {
  contextMenu: ContextMenuState | null;
  t: TFunction;
  onRequestClose: () => void;
  onAddAlias: () => void;
  onRenameAlias: (alias: string) => void;
  onOpenAliasSettings: (alias: string) => void;
  onDeleteAlias: (alias: string) => void;
  onEditProvider: (provider: string) => void;
  onDeleteProvider: (provider: string) => void;
  onOpenSourceSettings: (sourceId: string) => void;
}

export function DiagramContextMenu({
  contextMenu,
  t,
  onRequestClose,
  onAddAlias,
  onRenameAlias,
  onOpenAliasSettings,
  onDeleteAlias,
  onEditProvider,
  onDeleteProvider,
  onOpenSourceSettings,
}: DiagramContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const handleClick = (event: globalThis.MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        onRequestClose();
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onRequestClose();
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [contextMenu, onRequestClose]);

  if (!contextMenu) return null;

  const { type, data } = contextMenu;

  const renderBackground = () => (
    <button type="button" role="menuitem" className={styles.menuItem} onClick={onAddAlias}>
      {t('oauth_model_alias.diagram_add_alias')}
    </button>
  );

  const renderAlias = () => {
    if (!data) return null;
    return (
      <>
        <button
          type="button"
          role="menuitem"
          className={styles.menuItem}
          onClick={() => onRenameAlias(data)}
        >
          {t('oauth_model_alias.diagram_rename')}
        </button>
        <button
          type="button"
          role="menuitem"
          className={styles.menuItem}
          onClick={() => onOpenAliasSettings(data)}
        >
          {t('oauth_model_alias.diagram_settings')}
        </button>
        <div className={styles.menuDivider} />
        <button
          type="button"
          role="menuitem"
          className={`${styles.menuItem} ${styles.danger}`}
          onClick={() => onDeleteAlias(data)}
        >
          {t('oauth_model_alias.diagram_delete_alias')}
        </button>
      </>
    );
  };

  const renderProvider = () => {
    if (!data) return null;
    return (
      <>
        <button
          type="button"
          role="menuitem"
          className={styles.menuItem}
          onClick={() => onEditProvider(data)}
        >
          {t('common.edit')}
        </button>
        <div className={styles.menuDivider} />
        <button
          type="button"
          role="menuitem"
          className={`${styles.menuItem} ${styles.danger}`}
          onClick={() => onDeleteProvider(data)}
        >
          {t('oauth_model_alias.delete')}
        </button>
      </>
    );
  };

  const renderSource = () => {
    if (!data) return null;
    return (
      <button
        type="button"
        role="menuitem"
        className={styles.menuItem}
        onClick={() => onOpenSourceSettings(data)}
      >
        {t('oauth_model_alias.diagram_settings')}
      </button>
    );
  };

  return createPortal(
    <div
      ref={menuRef}
      className={styles.contextMenu}
      role="menu"
      style={{ top: contextMenu.y, left: contextMenu.x }}
      onClick={(e) => e.stopPropagation()}
    >
      {type === 'background' && renderBackground()}
      {type === 'alias' && renderAlias()}
      {type === 'provider' && renderProvider()}
      {type === 'source' && renderSource()}
    </div>,
    document.body
  );
}
