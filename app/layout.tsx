import type { ReactNode } from "react";
import { MarketingHeader } from "@/components/layout/marketing-header";
import { MarketingFooter } from "@/components/layout/marketing-footer";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useAppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";
import type { Theme } from "@/hooks/use-theme";

interface RootLayoutProps {
  children: ReactNode;
  theme: Theme;
  onToggleTheme: () => void;
}

export function RootLayout({
  children,
  theme,
  onToggleTheme,
}: RootLayoutProps) {
  const { route } = useAppRoute();
  const { user, isConfigured, loading } = useAuth();
  const isDashboard = route.startsWith("/dashboard");
  const canShowDashboardChrome = isDashboard && !loading && (Boolean(user) || !isConfigured);

  if (canShowDashboardChrome) {
    return (
      <DashboardShell theme={theme} onToggleTheme={onToggleTheme}>
        {children}
      </DashboardShell>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <MarketingHeader />
      <main className="flex-1">{children}</main>
      <MarketingFooter theme={theme} onToggleTheme={onToggleTheme} />
    </div>
  );
}
