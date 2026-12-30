import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  BarChart3,
  Bot,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  User,
  Users,
  Utensils,
  X,
} from "lucide-react";
import { useAppRoute, type AppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";
import { useProfilePhoto } from "@/hooks/use-profile-photo";
import type { Theme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

interface SidebarItem {
  label: string;
  shortLabel?: string;
  route: AppRoute;
  icon: typeof LayoutDashboard;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { label: "Overview", route: "/dashboard", icon: LayoutDashboard },
  { label: "My Profile", shortLabel: "Profile", route: "/dashboard/profile", icon: User },
  { label: "Workout Planner", shortLabel: "Workouts", route: "/dashboard/workouts", icon: Dumbbell },
  { label: "Diet Planner", shortLabel: "Nutrition", route: "/dashboard/nutrition", icon: Utensils },
  { label: "Daily Tracker", shortLabel: "Tracker", route: "/dashboard/tracker", icon: Activity },
  { label: "AI Fitness Coach", shortLabel: "Coach", route: "/dashboard/coach", icon: Bot },
  { label: "Progress Analytics", shortLabel: "Analytics", route: "/dashboard/progress", icon: BarChart3 },
  { label: "Household", route: "/dashboard/household", icon: Users },
  { label: "Settings", route: "/dashboard/settings", icon: Settings },
];

const TOP_PILL_ROUTES: AppRoute[] = [
  "/dashboard",
  "/dashboard/workouts",
  "/dashboard/nutrition",
  "/dashboard/tracker",
  "/dashboard/coach",
];

interface DashboardShellProps {
  children: ReactNode;
  theme: Theme;
  onToggleTheme: () => void;
}

export function DashboardShell({
  children,
  theme,
  onToggleTheme,
}: DashboardShellProps) {
  const { route, navigate } = useAppRoute();
  const { user, signOut } = useAuth();
  const { photoUrl } = useProfilePhoto(user?.id);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  const userInitial = (
    (typeof user?.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()[0]) ||
    user?.email?.[0] ||
    "U"
  ).toUpperCase();

  const activeItem =
    SIDEBAR_ITEMS.find((item) => item.route === route) ?? SIDEBAR_ITEMS[0];

  const topPillItems = TOP_PILL_ROUTES.map(
    (r) => SIDEBAR_ITEMS.find((item) => item.route === r)!,
  );

  const handleNav = (next: AppRoute) => {
    setSidebarOpen(false);
    navigate(next);
  };

  const handleSignOut = async () => {
    setLoggingOut(true);
    await signOut();
    setLoggingOut(false);
    setSidebarOpen(false);
  };

  const renderBrand = () => (
    <button
      type="button"
      onClick={() => handleNav("/")}
      className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm transition-transform duration-150 group-hover:scale-105">
        <Activity className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
      </span>
      <span className="font-display text-lg font-extrabold tracking-tight text-foreground">
        FILI
      </span>
    </button>
  );

  const renderSidebarFooter = () => (
    <div className="space-y-2 border-t border-border p-4">
      <div className="rounded-xl border border-border bg-muted/40 px-3 py-2.5">
        <p className="truncate text-xs font-semibold text-foreground">
          {user ? user.email : "Preview workspace"}
        </p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {user ? "Personal account" : "Sign in to sync data"}
        </p>
      </div>
      {user ? (
        <button
          type="button"
          disabled={loggingOut}
          onClick={handleSignOut}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{loggingOut ? "Signing out…" : "Log out"}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => handleNav("/")}
          className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
        >
          Back to website
        </button>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-card/60 lg:flex">
        <div className="flex h-16 items-center border-b border-border px-5">
          {renderBrand()}
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Dashboard navigation">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                  isActive
                    ? "bg-primary/14 text-primary font-semibold"
                    : "text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    isActive ? "text-primary" : "text-muted-foreground",
                  )}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {renderSidebarFooter()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[84vw] flex-col border-r border-border bg-card shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-5">
              {renderBrand()}
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setSidebarOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            <nav
              className="flex-1 space-y-1 overflow-y-auto p-3"
              aria-label="Mobile dashboard navigation"
            >
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = route === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleNav(item.route)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer",
                      isActive
                        ? "bg-primary/14 text-primary font-semibold"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive ? "text-primary" : "text-muted-foreground",
                      )}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            {renderSidebarFooter()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="fili-glass sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/75 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card/60 text-foreground transition-colors hover:bg-muted lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" strokeWidth={1.75} />
            </button>

            <div className="flex items-center gap-2 lg:hidden shrink-0">
              <span className="font-display text-base font-extrabold tracking-tight text-foreground">
                FILI
              </span>
            </div>

            <div className="hidden min-w-0 lg:block xl:hidden">
              <p className="truncate text-xs font-medium text-muted-foreground">
                {activeItem.label}
              </p>
            </div>

            {/* Clean Pill Navigation Tabs (XL desktop) */}
            <nav
              aria-label="Quick navigation"
              className="hidden items-center gap-1 rounded-full border border-border bg-muted/60 p-1 xl:flex"
            >
              {topPillItems.map((item) => {
                const isActive = route === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleNav(item.route)}
                    className={cn(
                      "whitespace-nowrap shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer",
                      isActive
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {item.shortLabel ?? item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="hidden items-center gap-1 rounded-full border border-border bg-muted/60 p-1 sm:flex"
              role="group"
              aria-label="Switch between personal workspace and shared household"
            >
              <button
                type="button"
                onClick={() =>
                  route === "/dashboard/household"
                    ? navigate("/dashboard")
                    : undefined
                }
                className={cn(
                  "whitespace-nowrap shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer",
                  route !== "/dashboard/household"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Personal
              </button>
              <button
                type="button"
                onClick={() => navigate("/dashboard/household")}
                className={cn(
                  "whitespace-nowrap shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer",
                  route === "/dashboard/household"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Household
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              title={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card/70 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-[#F59E0B]" strokeWidth={1.75} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNav("/dashboard/profile")}
              aria-label="Open My Profile"
              title="My Profile"
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-primary/15 text-xs font-bold text-primary transition-all duration-150 hover:ring-2 hover:ring-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                route === "/dashboard/profile"
                  ? "border-primary ring-2 ring-primary/40"
                  : "border-primary/40",
              )}
            >
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="Your profile photo"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span aria-hidden="true">{userInitial}</span>
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10 animate-fade-up">
          {children}
        </main>
      </div>
    </div>
  );
}
