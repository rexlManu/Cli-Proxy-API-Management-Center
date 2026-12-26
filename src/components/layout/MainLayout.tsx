import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MenuIcon, SearchIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, type Location } from 'react-router-dom';
import { cn } from 'cn';
import { Button } from '@/components/ayane/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ayane/sheet';
import { SidebarInset, SidebarProvider } from '@/components/ayane/sidebar';
import { CommandPalette } from '@/components/common/CommandPalette';
import { PageTransition } from '@/components/common/PageTransition';
import type { PaletteItem } from '@/components/common/paletteItems';
import { IconSidebarOauth } from '@/components/ui/icons';
import { hasOpenDialog } from '@/components/ui/openDialog';
import { deriveAuthFileIdentity } from '@/features/authFiles/identity';
import { PluginProviderLogos } from '@/features/plugins/providerLogos';
import { triggerHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { MainRoutes } from '@/router/MainRoutes';
import { useAuthStore, useConfigStore, useNotificationStore, useThemeStore } from '@/stores';
import { getSidebarShortcutLabel, isSidebarToggleShortcut } from '@/utils/sidebarShortcut';
import { AppSidebar } from './AppSidebar';
import { buildNavigation, navLinksOf } from './navigation';
import { SidebarActions } from './SidebarActions';
import { THEMES } from './themes';
import { useShellData } from './useShellData';

const IS_MAC = /(Mac|iPhone|iPod|iPad)/i.test(navigator.userAgent);

const renderMainRoutes = (location: Location) => <MainRoutes location={location} />;

const isAccountPage = (pathname: string) =>
  pathname === '/oauth' || pathname.startsWith('/auth-files');

/** Signing in and the model rules are steps of the accounts page, which stays as it was left. */
const keepsAccountPage = (from: string, to: string) =>
  isAccountPage(from) && isAccountPage(to) && to !== '/auth-files';

/** The frame of every page behind the login: sidebar, command palette and the scrolling page. */
export function MainLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const showNotification = useNotificationStore((state) => state.showNotification);
  const logout = useAuthStore((state) => state.logout);
  const apiBase = useAuthStore((state) => state.apiBase);
  const supportsPlugin = useAuthStore((state) => state.supportsPlugin);
  const fetchConfig = useConfigStore((state) => state.fetchConfig);
  const clearCache = useConfigStore((state) => state.clearCache);
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);

  const [collapsed, setCollapsed] = useLocalStorage('sidebarCollapsed', false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { authFiles, pluginResources, pluginLogos, reload } = useShellData();

  const groups = buildNavigation({
    t,
    supportsPlugin,
    accountCount: authFiles?.length ?? null,
    pluginResources,
    apiBase,
  });

  useEffect(() => {
    fetchConfig().catch(() => {
      // Ignore the initial failure; the login flow shows the user-facing prompt.
    });
  }, [fetchConfig]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === 'k' &&
        !event.defaultPrevented
      ) {
        // A dialog or sheet may hold unsaved input, so leave it alone.
        if (!paletteOpen && hasOpenDialog()) return;
        event.preventDefault();
        setPaletteOpen(!paletteOpen);
      } else if (isSidebarToggleShortcut(event)) {
        event.preventDefault();
        setCollapsed((previous) => !previous);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paletteOpen, setCollapsed]);

  // Bars that float over the page centre on it, not on the window.
  useLayoutEffect(() => {
    const page = scrollRef.current;
    if (!page) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      const { left, width } = page.getBoundingClientRect();
      root.style.setProperty('--content-center-x', `${left + width / 2}px`);
    });
    observer.observe(page);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--content-center-x');
    };
  }, []);

  const refreshAll = async () => {
    clearCache();
    const results = await Promise.allSettled([
      fetchConfig(true),
      ...reload(),
      triggerHeaderRefresh(),
    ]);
    const failure = results.find((result) => result.status === 'rejected');
    if (!failure) {
      showNotification(t('notification.data_refreshed'), 'success');
      return;
    }
    const { reason } = failure;
    const message =
      typeof reason === 'string' ? reason : reason instanceof Error ? reason.message : '';
    showNotification(
      `${t('notification.refresh_failed')}${message ? `: ${message}` : ''}`,
      'error'
    );
  };

  const openPalette = () => {
    setDrawerOpen(false);
    setPaletteOpen(true);
  };

  const paletteItems: PaletteItem[] = [
    {
      id: 'page:/oauth',
      group: 'pages',
      label: t('nav.oauth'),
      icon: <IconSidebarOauth />,
      run: () => navigate('/oauth'),
    },
    ...navLinksOf(groups).map((item) => ({
      id: `page:${item.path}`,
      group: 'pages' as const,
      label: item.label,
      icon: item.icon,
      run: () => navigate(item.path),
    })),
    {
      id: 'action:refresh',
      group: 'actions',
      label: t('header.refresh_all'),
      run: () => void refreshAll(),
    },
    ...THEMES.filter((option) => option !== theme).map((option) => ({
      id: `action:theme-${option}`,
      group: 'actions' as const,
      label: `${t('theme.switch')}: ${t(`theme.${option}`)}`,
      run: () => setTheme(option),
    })),
    { id: 'action:logout', group: 'actions', label: t('header.logout'), run: logout },
    ...(authFiles ?? []).map((file) => ({
      id: `account:${file.name}`,
      group: 'accounts' as const,
      label: deriveAuthFileIdentity(file).primary,
      detail: file.name,
      run: () => navigate(`/auth-files?search=${encodeURIComponent(file.name)}`),
    })),
  ];

  // The log fills the window and scrolls itself; a plugin brings its own page.
  const isLogs = pathname.startsWith('/logs');
  const isPluginPage = pathname.startsWith('/plugin-pages');
  const actions = <SidebarActions onRefresh={refreshAll} />;

  return (
    <SidebarProvider
      collapsed={collapsed}
      onCollapsedChange={setCollapsed}
      className="h-dvh max-md:flex-col"
    >
      <header className="flex h-12 shrink-0 items-center gap-1 ay-chrome px-2 md:hidden">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('sidebar.toggle_expand')}
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
        >
          <MenuIcon />
        </Button>
        <span className="min-w-0 flex-1 truncate text-base font-semibold text-fg-1">
          {t('title.abbr')}
        </span>
        <Button variant="ghost" size="icon" aria-label={t('palette.title')} onClick={openPalette}>
          <SearchIcon />
        </Button>
      </header>

      <AppSidebar
        className="max-md:hidden"
        groups={groups}
        actions={actions}
        onSearch={openPalette}
        shortcuts={{ search: IS_MAC ? '⌘K' : 'Ctrl K', toggle: getSidebarShortcutLabel(IS_MAC) }}
      />

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" showCloseButton={false} className="data-[side=left]:w-72">
          <SheetTitle className="sr-only">{t('title.abbr')}</SheetTitle>
          <SidebarProvider className="h-full">
            <AppSidebar
              className="w-full rounded-r-lg"
              groups={groups}
              actions={actions}
              onSearch={openPalette}
              onNavigate={() => setDrawerOpen(false)}
            />
          </SidebarProvider>
        </SheetContent>
      </Sheet>

      <SidebarInset className="min-h-0">
        <div
          ref={scrollRef}
          className={cn(
            'isolate flex min-h-0 flex-1 flex-col',
            isLogs || isPluginPage ? 'overflow-hidden' : 'overflow-y-auto'
          )}
        >
          <main
            className={cn(
              'flex min-w-0 flex-1 flex-col',
              !isPluginPage &&
                'mx-auto w-full max-w-[1440px] px-4 pt-5 pb-10 md:px-6 md:pt-6 lg:px-8',
              isLogs && 'min-h-0 max-md:px-2 max-md:pt-2 md:pb-6',
              isLogs && 'max-md:pb-safe',
              isPluginPage && 'min-h-0'
            )}
          >
            <PluginProviderLogos.Provider value={pluginLogos}>
              <PageTransition
                render={renderMainRoutes}
                keepsPrevious={keepsAccountPage}
                scrollContainerRef={scrollRef}
              />
            </PluginProviderLogos.Provider>
          </main>
        </div>
      </SidebarInset>

      <CommandPalette
        open={paletteOpen}
        items={paletteItems}
        onClose={() => setPaletteOpen(false)}
      />
    </SidebarProvider>
  );
}
