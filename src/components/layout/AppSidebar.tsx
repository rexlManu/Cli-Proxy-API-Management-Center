import { useState, type ComponentProps, type ReactNode } from 'react';
import { SearchIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { cn } from 'cn';
import { Kbd } from '@/components/ayane/kbd';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarTrigger,
  useSidebar,
} from '@/components/ayane/sidebar';
import { BrandMark } from '@/components/common/BrandMark';
import { IconChevronDown } from '@/components/ui/icons';
import { Tooltip } from '@/components/ui/Tooltip';
import { isActivePath, type NavFolderItem, type NavGroup, type NavLinkItem } from './navigation';

interface AppSidebarProps extends ComponentProps<typeof Sidebar> {
  groups: readonly NavGroup[];
  /** Footer controls. */
  actions: ReactNode;
  onSearch: () => void;
  /** After a page was picked, for example to close the drawer on phones. */
  onNavigate?: () => void;
  /** Key hints; left out in the drawer on phones, which also cannot collapse. */
  shortcuts?: { search: string; toggle: string };
}

export function AppSidebar({
  groups,
  actions,
  onSearch,
  onNavigate,
  shortcuts,
  ...props
}: AppSidebarProps) {
  const { t } = useTranslation();
  const { collapsed } = useSidebar();
  const searchLabel = t('palette.title');

  return (
    <Sidebar {...props}>
      <SidebarHeader className="gap-3">
        <div className="flex h-8 items-center gap-2.5 pl-1 group-data-collapsed/sidebar:h-auto group-data-collapsed/sidebar:flex-col group-data-collapsed/sidebar:pl-0">
          <BrandMark className="h-5 w-6 shrink-0" />
          {collapsed ? null : (
            <span className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight text-fg-1">
              {t('title.abbr')}
            </span>
          )}
          {shortcuts ? (
            <Tooltip
              content={`${t(collapsed ? 'sidebar.expand' : 'sidebar.collapse')} (${shortcuts.toggle})`}
            >
              <SidebarTrigger />
            </Tooltip>
          ) : null}
        </div>
        <Tooltip content={collapsed ? searchLabel : null}>
          <button
            type="button"
            onClick={onSearch}
            aria-label={searchLabel}
            className="flex h-8 w-full items-center gap-2.5 rounded-sm ay-well px-2 text-sm text-fg-3 transition-colors duration-(--t-base) group-data-collapsed/sidebar:size-10 group-data-collapsed/sidebar:justify-center group-data-collapsed/sidebar:px-0 hover:text-fg-1 pointer-coarse:h-10"
          >
            <SearchIcon aria-hidden className="size-4 shrink-0" />
            {collapsed ? null : (
              <>
                <span className="flex-1 text-left">{searchLabel}</span>
                {shortcuts ? <Kbd className="pointer-coarse:hidden">{shortcuts.search}</Kbd> : null}
              </>
            )}
          </button>
        </Tooltip>
      </SidebarHeader>

      <SidebarContent className="scrollbar-none">
        <nav aria-label={t('title.abbr')} className="flex flex-col gap-5">
          {groups.map((group, index) => (
            <SidebarGroup key={group.id}>
              {group.label ? (
                <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              ) : collapsed && index > 0 ? (
                <div className="mx-2 -mt-2.5 mb-2 h-px bg-line" />
              ) : null}
              <SidebarMenu>
                {group.items.map((item) =>
                  'pages' in item ? (
                    <PluginFolder key={item.id} item={item} onNavigate={onNavigate} />
                  ) : (
                    <PageLink key={item.path} item={item} onNavigate={onNavigate} />
                  )
                )}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>

      <SidebarFooter className="border-t border-line">{actions}</SidebarFooter>
    </Sidebar>
  );
}

function NavTooltip({ label, meta }: { label: string; meta: string }) {
  return (
    <span className="flex flex-col">
      <span className="font-medium">{label}</span>
      <span className="text-fg-3">{meta}</span>
    </span>
  );
}

function PageLink({ item, onNavigate }: { item: NavLinkItem; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={isActivePath(item.path, pathname)}
        tooltip={<NavTooltip label={item.label} meta={item.count?.label ?? item.meta} />}
        render={<Link to={item.path} onClick={onNavigate} />}
      >
        {item.icon}
        <span>{item.label}</span>
        {item.count ? (
          <SidebarMenuBadge>
            {item.count.value > 0 ? <span aria-hidden>{item.count.value}</span> : null}
            <span className="sr-only">{item.count.label}</span>
          </SidebarMenuBadge>
        ) : null}
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/** A plugin with several pages. Its pages need the labels, so opening it unfolds the sidebar. */
function PluginFolder({ item, onNavigate }: { item: NavFolderItem; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const { collapsed, setCollapsed } = useSidebar();
  const [expanded, setExpanded] = useState(false);
  const isCurrent = item.pages.some((page) => isActivePath(page.path, pathname));
  const isOpen = !collapsed && (isCurrent || expanded);

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        aria-expanded={isOpen}
        tooltip={<NavTooltip label={item.label} meta={item.meta} />}
        onClick={() => {
          setExpanded(collapsed || !expanded);
          setCollapsed(false);
        }}
      >
        {item.icon}
        <span>{item.label}</span>
        <IconChevronDown aria-hidden className={cn('ml-auto size-3.5', isOpen && 'rotate-180')} />
      </SidebarMenuButton>
      {isOpen ? (
        <SidebarMenuSub>
          {item.pages.map((page) => (
            <li key={page.path}>
              <SidebarMenuSubButton
                isActive={isActivePath(page.path, pathname)}
                render={<Link to={page.path} onClick={onNavigate} />}
              >
                <span>{page.label}</span>
              </SidebarMenuSubButton>
            </li>
          ))}
        </SidebarMenuSub>
      ) : null}
    </SidebarMenuItem>
  );
}
