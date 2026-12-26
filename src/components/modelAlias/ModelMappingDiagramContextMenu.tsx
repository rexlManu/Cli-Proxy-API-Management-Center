import type { TFunction } from 'i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ayane/dropdown-menu';
import type { ContextMenuState } from './ModelMappingDiagramTypes';

interface DiagramContextMenuProps {
  open: boolean;
  /** Where it opens and for what. Kept while it closes, so it does not empty during the fade. */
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

/** The right-click menu of a diagram node. It hangs on an empty trigger at the pointer. */
export function DiagramContextMenu({
  open,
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
  if (!contextMenu) return null;
  const { type, data = '' } = contextMenu;

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        if (!next) onRequestClose();
      }}
      // A right click on another node moves the menu there.
      modal={false}
    >
      <DropdownMenuTrigger
        nativeButton={false}
        tabIndex={-1}
        aria-hidden="true"
        render={
          <span
            className="pointer-events-none fixed size-0"
            style={{ top: contextMenu.y, left: contextMenu.x }}
          />
        }
      />
      <DropdownMenuContent key={`${contextMenu.x}:${contextMenu.y}`} finalFocus={false}>
        {type === 'background' ? (
          <DropdownMenuItem onClick={onAddAlias}>
            {t('oauth_model_alias.diagram_add_alias')}
          </DropdownMenuItem>
        ) : type === 'source' ? (
          <DropdownMenuItem onClick={() => onOpenSourceSettings(data)}>
            {t('oauth_model_alias.diagram_settings')}
          </DropdownMenuItem>
        ) : type === 'alias' ? (
          <>
            <DropdownMenuItem onClick={() => onRenameAlias(data)}>
              {t('oauth_model_alias.diagram_rename')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onOpenAliasSettings(data)}>
              {t('oauth_model_alias.diagram_settings')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="danger" onClick={() => onDeleteAlias(data)}>
              {t('oauth_model_alias.diagram_delete_alias')}
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem onClick={() => onEditProvider(data)}>
              {t('common.edit')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="danger" onClick={() => onDeleteProvider(data)}>
              {t('oauth_model_alias.delete')}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
