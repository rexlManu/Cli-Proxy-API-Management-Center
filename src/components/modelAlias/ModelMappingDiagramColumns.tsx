import type { DragEvent, MouseEvent as ReactMouseEvent, RefObject } from 'react';
import { cn } from 'cn';
import { Button } from '@/components/ayane/button';
import { IconChevronDown } from '@/components/ui/icons';
import type { AliasNode, ProviderNode, SourceNode } from './ModelMappingDiagramTypes';

/** Above the links, which are drawn behind the columns. */
const COLUMN = 'relative flex min-w-50 shrink-0 flex-col items-start gap-2';
const NODE =
  'flex min-h-9 w-full max-w-70 items-center gap-3 rounded-sm bg-solid-2 px-3 text-xs text-fg-1 shadow-edge transition-colors duration-(--t-base) ease-ui hover:bg-surface-3 pointer-coarse:min-h-10';
const LINKABLE = 'cursor-grab active:cursor-grabbing';
const PICKED = 'shadow-focus-inset';

function ColumnHeader({ children }: { children: string }) {
  return <div className="mb-1 text-xs text-fg-3">{children}</div>;
}

interface ProviderColumnProps {
  providerNodes: ProviderNode[];
  collapsedProviders: Set<string>;
  providerGroupHeights?: Record<string, number>;
  providerRefs: RefObject<Map<string, HTMLDivElement>>;
  onToggleCollapse: (provider: string) => void;
  onContextMenu: (e: ReactMouseEvent, type: 'provider' | 'background', data?: string) => void;
  label: string;
  expandLabel: string;
  collapseLabel: string;
}

export function ProviderColumn({
  providerNodes,
  collapsedProviders,
  providerGroupHeights = {},
  providerRefs,
  onToggleCollapse,
  onContextMenu,
  label,
  expandLabel,
  collapseLabel,
}: ProviderColumnProps) {
  return (
    <div
      className={cn(COLUMN, 'min-w-40')}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu(e, 'background');
      }}
    >
      <ColumnHeader>{label}</ColumnHeader>
      {providerNodes.map(({ provider, sources }) => {
        const collapsed = collapsedProviders.has(provider);
        const groupHeight = collapsed ? undefined : providerGroupHeights[provider];
        return (
          <div
            key={provider}
            className="flex w-full items-center"
            style={groupHeight ? { height: groupHeight } : undefined}
          >
            <div
              ref={(el) => {
                if (el) providerRefs.current?.set(provider, el);
                else providerRefs.current?.delete(provider);
              }}
              className={cn(NODE, 'gap-1 pl-1')}
              data-node={`provider:${provider}`}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onContextMenu(e, 'provider', provider);
              }}
            >
              <Button
                variant="ghost"
                size="icon-sm"
                aria-expanded={!collapsed}
                onClick={() => onToggleCollapse(provider)}
                aria-label={collapsed ? expandLabel : collapseLabel}
                title={collapsed ? expandLabel : collapseLabel}
              >
                <IconChevronDown className={collapsed ? '-rotate-90' : undefined} />
              </Button>
              <span className="min-w-0 flex-1 truncate font-medium">{provider}</span>
              <span className="text-fg-3 tabular-nums">{sources.length}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface SourceColumnProps {
  providerNodes: ProviderNode[];
  collapsedProviders: Set<string>;
  sourceRefs: RefObject<Map<string, HTMLDivElement>>;
  selectedSourceId?: string | null;
  onSelectSource?: (source: SourceNode) => void;
  draggedSource: SourceNode | null;
  dropTargetSource: string | null;
  draggable: boolean;
  onDragStart: (e: DragEvent, source: SourceNode) => void;
  onDragEnd: () => void;
  onDragOver: (e: DragEvent, source: SourceNode) => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent, source: SourceNode) => void;
  onContextMenu: (e: ReactMouseEvent, type: 'source' | 'background', data?: string) => void;
  label: string;
}

export function SourceColumn({
  providerNodes,
  collapsedProviders,
  sourceRefs,
  selectedSourceId,
  onSelectSource,
  draggedSource,
  dropTargetSource,
  draggable,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onContextMenu,
  label,
}: SourceColumnProps) {
  return (
    <div
      className={COLUMN}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu(e, 'background');
      }}
    >
      <ColumnHeader>{label}</ColumnHeader>
      {providerNodes.flatMap(({ provider, sources }) => {
        if (collapsedProviders.has(provider)) return [];
        return sources.map((source) => (
          <div
            key={source.id}
            ref={(el) => {
              if (el) sourceRefs.current?.set(source.id, el);
              else sourceRefs.current?.delete(source.id);
            }}
            className={cn(
              NODE,
              draggable && LINKABLE,
              draggedSource?.id === source.id && 'opacity-50',
              (dropTargetSource === source.id || selectedSourceId === source.id) && PICKED
            )}
            data-node={`source:${source.id}`}
            onClick={() => onSelectSource?.(source)}
            draggable={draggable}
            onDragStart={(e) => onDragStart(e, source)}
            onDragEnd={onDragEnd}
            onDragOver={(e) => onDragOver(e, source)}
            onDragLeave={onDragLeave}
            onDrop={(e) => onDrop(e, source)}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onContextMenu(e, 'source', source.id);
            }}
          >
            <span className="min-w-0 flex-1 truncate font-mono" title={source.name}>
              {source.name}
            </span>
          </div>
        ));
      })}
    </div>
  );
}

interface AliasColumnProps {
  aliasNodes: AliasNode[];
  aliasRefs: RefObject<Map<string, HTMLDivElement>>;
  dropTargetAlias: string | null;
  draggedAlias: string | null;
  selectedAlias?: string | null;
  onSelectAlias?: (alias: string) => void;
  draggable: boolean;
  onDragStart: (e: DragEvent, alias: string) => void;
  onDragEnd: () => void;
  onDragOver: (e: DragEvent, alias: string) => void;
  onDragLeave: () => void;
  onDrop: (e: DragEvent, alias: string) => void;
  onContextMenu: (e: ReactMouseEvent, type: 'alias' | 'background', data?: string) => void;
  label: string;
}

export function AliasColumn({
  aliasNodes,
  aliasRefs,
  dropTargetAlias,
  draggedAlias,
  selectedAlias,
  onSelectAlias,
  draggable,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onContextMenu,
  label,
}: AliasColumnProps) {
  return (
    <div
      className={COLUMN}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu(e, 'background');
      }}
    >
      <ColumnHeader>{label}</ColumnHeader>
      {aliasNodes.map((node) => (
        <div
          key={node.id}
          ref={(el) => {
            if (el) aliasRefs.current?.set(node.id, el);
            else aliasRefs.current?.delete(node.id);
          }}
          className={cn(
            NODE,
            draggable && LINKABLE,
            draggedAlias === node.alias && 'opacity-50',
            (dropTargetAlias === node.alias || selectedAlias === node.alias) && PICKED
          )}
          data-node={`alias:${node.alias}`}
          onClick={() => onSelectAlias?.(node.alias)}
          draggable={draggable}
          onDragStart={(e) => onDragStart(e, node.alias)}
          onDragEnd={onDragEnd}
          onDragOver={(e) => onDragOver(e, node.alias)}
          onDragLeave={onDragLeave}
          onDrop={(e) => onDrop(e, node.alias)}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onContextMenu(e, 'alias', node.alias);
          }}
        >
          <span className="min-w-0 flex-1 truncate font-mono" title={node.alias}>
            {node.alias}
          </span>
          <span className="text-fg-3 tabular-nums">{node.sources.length}</span>
        </div>
      ))}
    </div>
  );
}
