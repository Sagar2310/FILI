/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { RootLayout } from "@/app/layout";
import AppRouterView from "@/app/page";
import { AppRouteProvider } from "@/hooks/use-app-route";
import { AuthProvider } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";

function AppShell() {
  const { theme, toggleTheme } = useTheme();
  return (
    <RootLayout theme={theme} onToggleTheme={toggleTheme}>
      <AppRouterView theme={theme} onToggleTheme={toggleTheme} />
    </RootLayout>
  );
}

export default function App() {
  return (
    <AppRouteProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </AppRouteProvider>
  );
}
