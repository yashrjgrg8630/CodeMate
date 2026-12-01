import { useEffect, useState, type CSSProperties } from "react";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  BriefcaseBusiness,
  Fingerprint,
  Gauge,
  History,
  Keyboard,
  LayoutDashboard,
  LogOut,
  MessagesSquare,
  Route as RouteIcon,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { AuthPage } from "@/components/app/AuthPage";
import { InlineTaskFeedback } from "@/components/app/shared";
import { CodeMateLogo } from "@/components/brand/CodeMateLogo";
import { usePendingBackgroundTaskCount } from "@/hooks/use-background-task";
import { getCurrentUser, logout } from "@/services/authService";
import { cn } from "@/lib/utils";

const CODE_NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/analyzer", label: "Code Analyzer", icon: Terminal },
  { to: "/optimizer", label: "Optimizer", icon: Sparkles },
  { to: "/converter", label: "Converter", icon: ArrowLeftRight },
  { to: "/benchmark", label: "Benchmark", icon: Gauge },
  { to: "/history", label: "History", icon: History },
] as const;

const CAREER_NAV = [
  { to: "/career", label: "Job Analyzer", icon: BriefcaseBusiness },
  { to: "/roadmap", label: "DSA Roadmap", icon: RouteIcon },
  { to: "/practice", label: "Adaptive Practice", icon: Target },
  { to: "/interview", label: "Mock Interview", icon: MessagesSquare },
  { to: "/progress", label: "Progress & DNA", icon: Activity },
] as const;

const GROWTH_NAV = [
  { to: "/twin", label: "Developer Twin", icon: Fingerprint },
  { to: "/review", label: "Code Review", icon: ShieldCheck },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

const ROUTE_LABELS: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/analyzer": "Code Analyzer",
  "/optimizer": "Solution Optimizer",
  "/converter": "Language Converter",
  "/benchmark": "Benchmark",
  "/history": "History",
  "/career": "Job Analyzer",
  "/roadmap": "DSA Roadmap",
  "/interview": "Mock Interview",
  "/progress": "Progress & DNA",
  "/twin": "Developer Twin",
  "/review": "Code Review Simulator",
  "/practice": "Adaptive Practice",
  "/settings": "Settings",
};

interface NavItemConfig {
  to: string;
  label: string;
  icon: LucideIcon;
}

function SidebarNavGroup({
  label,
  items,
  pathname,
}: {
  label: string;
  items: readonly NavItemConfig[];
  pathname: string;
}) {
  return (
    <SidebarGroup className="workspace-nav-group p-0">
      <SidebarGroupLabel className="workspace-nav-group__label mb-1 h-auto px-2.5 font-sans text-[10px] font-semibold uppercase tracking-[0.14em] group-data-[collapsible=icon]:hidden">
        {label}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="workspace-nav-menu gap-1">
          {items.map((item) => {
            const isActive = pathname === item.to;
            return (
              <SidebarMenuItem key={item.to}>
                <SidebarMenuButton
                  asChild
                  isActive={isActive}
                  tooltip={item.label}
                  className={cn(
                    "workspace-nav-item group/nav relative h-[34px] rounded-lg px-2.5 transition-[background-color,color,border-color] duration-150",
                    "group-data-[collapsible=icon]:!size-9 group-data-[collapsible=icon]:!p-0 group-data-[collapsible=icon]:justify-center",
                    isActive && "workspace-nav-item--active font-medium",
                  )}
                >
                  <Link to={item.to} className="flex items-center gap-2.5">
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="workspace-nav-item__marker absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[2.5px] rounded-r-full group-data-[collapsible=icon]:hidden"
                      />
                    ) : null}
                    <item.icon
                      strokeWidth={1.75}
                      className={cn(
                        "workspace-nav-item__icon size-4 shrink-0 transition-[color,transform] duration-150",
                        isActive && "workspace-nav-item__icon--active",
                      )}
                    />
                    <span className="truncate text-[13px] tracking-[-0.01em] group-data-[collapsible=icon]:hidden">
                      {item.label}
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function SidebarRouteSync({ pathname }: { pathname: string }) {
  const { setOpenMobile } = useSidebar();

  useEffect(() => {
    setOpenMobile(false);
  }, [pathname, setOpenMobile]);

  return null;
}

export function AppShell() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [sessionExpired, setSessionExpired] = useState(false);
  const pendingTaskCount = usePendingBackgroundTaskCount();

  const userQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: getCurrentUser,
    enabled: typeof window !== "undefined",
    retry: false,
  });

  useEffect(() => {
    if (userQuery.data === null) return;

    document.documentElement.classList.remove("dark");
    document.documentElement.classList.add("workspace-theme");
    return () => document.documentElement.classList.remove("workspace-theme");
  }, [userQuery.data]);

  useEffect(() => {
    const onUnauthorized = () => {
      const hadUser = Boolean(queryClient.getQueryData(["auth", "me"]));
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== "auth",
      });
      queryClient.setQueryData(["auth", "me"], null);
      if (hadUser) {
        setSessionExpired(true);
      }
    };
    window.addEventListener("codemate:unauthorized", onUnauthorized);
    return () => window.removeEventListener("codemate:unauthorized", onUnauthorized);
  }, [queryClient]);

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== "auth",
      });
      queryClient.setQueryData(["auth", "me"], null);
      // Leave the protected URL so the sign-in screen is not shown under it.
      void navigate({ to: "/login", replace: true });
    },
  });

  const currentLabel = ROUTE_LABELS[pathname] || "Workspace";

  if (userQuery.data === null) {
    return (
      <AuthPage
        redirectTo={pathname}
        sessionInvalid
        sessionExpired={sessionExpired}
        onAuthenticated={() => setSessionExpired(false)}
      />
    );
  }

  return (
    <div className="workspace-shell">
      <SidebarProvider
        style={
          {
            "--sidebar-width": "14.5rem",
            "--sidebar-width-icon": "3.5rem",
          } as CSSProperties
        }
      >
        <SidebarRouteSync pathname={pathname} />
        <Sidebar collapsible="icon" className="workspace-sidebar z-20">
          <SidebarHeader className="workspace-sidebar__header px-3.5 py-3 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:py-3">
            <Link
              to="/"
              aria-label="CodeMate AI home"
              className="workspace-brand group/brand flex items-center rounded-lg px-0.5 py-0.5 transition-opacity duration-150 hover:opacity-90 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
            >
              <CodeMateLogo
                size={32}
                tone="light"
                subtitle="Studio Workspace"
                className="group-data-[collapsible=icon]:hidden"
              />
              <CodeMateLogo
                size={32}
                tone="light"
                compact
                className="hidden group-data-[collapsible=icon]:inline-flex"
              />
            </Link>
          </SidebarHeader>

          <SidebarContent className="workspace-sidebar__content gap-4 overflow-x-hidden px-3 py-4 group-data-[collapsible=icon]:px-2">
            <SidebarNavGroup label="Code Intelligence" items={CODE_NAV} pathname={pathname} />
            <SidebarNavGroup label="Career & Prep" items={CAREER_NAV} pathname={pathname} />
            <SidebarNavGroup label="Growth Intelligence" items={GROWTH_NAV} pathname={pathname} />

            <div
              className="workspace-sidebar__shortcuts group-data-[collapsible=icon]:hidden"
              aria-label="Keyboard shortcuts"
            >
              <div className="workspace-sidebar__shortcuts-title flex items-center gap-1.5">
                <Keyboard aria-hidden="true" strokeWidth={1.75} className="size-3" />
                Shortcuts
              </div>
              <div className="workspace-sidebar__shortcut">
                <span>Toggle sidebar</span>
                <kbd>Ctrl / ⌘ B</kbd>
              </div>
              <div className="workspace-sidebar__shortcut">
                <span>Close panels</span>
                <kbd>Esc</kbd>
              </div>
            </div>
          </SidebarContent>

          <SidebarFooter className="workspace-sidebar__footer px-3 py-2 group-data-[collapsible=icon]:px-2">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip="Back to Landing"
                  className="workspace-nav-item group/back h-[34px] rounded-lg px-2.5 transition-[background-color,color] duration-150 group-data-[collapsible=icon]:!size-9 group-data-[collapsible=icon]:!p-0 group-data-[collapsible=icon]:justify-center"
                >
                  <Link to="/" className="flex items-center gap-2.5">
                    <ArrowLeft
                      strokeWidth={1.75}
                      className="workspace-nav-item__icon size-4 shrink-0 transition-transform duration-150 group-hover/back:-translate-x-0.5"
                    />
                    <span className="truncate text-[12.5px] font-medium tracking-[-0.01em] group-data-[collapsible=icon]:hidden">
                      Back to Landing
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>

        <SidebarInset className="workspace-main relative z-10">
          <header className="workspace-topbar-wrap">
            <div className="workspace-topbar">
              <div className="workspace-topbar__inner flex h-14 items-center justify-between gap-3 px-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <SidebarTrigger className="workspace-sidebar-trigger" />
                  <Separator orientation="vertical" className="workspace-topbar__divider h-4" />
                  <div className="workspace-topbar__crumbs flex items-center gap-2 truncate">
                    <Link
                      to="/dashboard"
                      className="workspace-topbar__root hidden sm:inline transition-colors"
                    >
                      Workspace
                    </Link>
                    <span className="workspace-topbar__slash hidden sm:inline">/</span>
                    <span className="workspace-topbar__current truncate">{currentLabel}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                  {pendingTaskCount > 0 ? (
                    <span
                      className="workspace-task-indicator"
                      role="status"
                      aria-label={`${pendingTaskCount} background task${pendingTaskCount === 1 ? "" : "s"} in progress`}
                      title={`${pendingTaskCount} task${pendingTaskCount === 1 ? "" : "s"} in progress`}
                    >
                      <span className="workspace-task-indicator__line" aria-hidden="true" />
                      {pendingTaskCount > 1 ? (
                        <span className="pr-1 text-[10px] tabular-nums">{pendingTaskCount}</span>
                      ) : null}
                    </span>
                  ) : null}
                  {userQuery.data ? (
                    <>
                      <span className="workspace-topbar__user hidden lg:inline-flex items-center gap-2 px-2 text-xs font-medium">
                        <span className="max-w-[160px] truncate">{userQuery.data.name}</span>
                      </span>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => logoutMutation.mutate()}
                        disabled={logoutMutation.isPending}
                        className="workspace-signout h-8 rounded-md text-xs"
                      >
                        <LogOut className="size-3.5 sm:mr-1" />
                        <span className="hidden sm:inline">
                          {logoutMutation.isPending ? "Signing out…" : "Sign out"}
                        </span>
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
              {logoutMutation.isError ? (
                <div className="px-4 pb-2">
                  <InlineTaskFeedback
                    state="error"
                    message={logoutMutation.error.message}
                    onRetry={() => logoutMutation.mutate()}
                  />
                </div>
              ) : null}
            </div>
          </header>

          <main
            key={pathname}
            className="workspace-content mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8 space-y-6 animate-page-enter"
          >
            <Outlet />
          </main>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
