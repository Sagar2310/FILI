import { Moon, Sun } from "lucide-react";
import { useAppRoute } from "@/hooks/use-app-route";
import type { Theme } from "@/hooks/use-theme";

interface MarketingFooterProps {
  theme: Theme;
  onToggleTheme: () => void;
}

export function MarketingFooter({ theme, onToggleTheme }: MarketingFooterProps) {
  const { navigate } = useAppRoute();

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto max-w-6xl px-6 py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="font-display text-lg font-bold tracking-tight text-foreground cursor-pointer"
            >
              FILI
            </button>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Structured training, daily nutrition, recovery logs, and future
              AI-assisted coaching inside one quiet, dependable workspace.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h3 className="text-xs font-semibold text-foreground">Product</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate("/", "features")}
                    className="transition-colors hover:text-foreground cursor-pointer"
                  >
                    Features
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate("/", "how-it-works")}
                    className="transition-colors hover:text-foreground cursor-pointer"
                  >
                    How it works
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate("/", "ai-coach")}
                    className="transition-colors hover:text-foreground cursor-pointer"
                  >
                    AI Coach
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-foreground">Workspace</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate("/dashboard")}
                    className="transition-colors hover:text-foreground cursor-pointer"
                  >
                    Dashboard preview
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate("/onboarding")}
                    className="transition-colors hover:text-foreground cursor-pointer"
                  >
                    Onboarding
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate("/dashboard/progress")}
                    className="transition-colors hover:text-foreground cursor-pointer"
                  >
                    Progress Analytics
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-foreground">Account</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate("/login")}
                    className="transition-colors hover:text-foreground cursor-pointer"
                  >
                    Log in
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate("/register")}
                    className="transition-colors hover:text-foreground cursor-pointer"
                  >
                    Create account
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground cursor-pointer"
                  >
                    {theme === "dark" ? (
                      <Sun className="h-3.5 w-3.5" />
                    ) : (
                      <Moon className="h-3.5 w-3.5" />
                    )}
                    <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} FILI. Frontend UI preview build.</p>
          <p>Authentication, database writes, and live AI coaching are not yet connected.</p>
        </div>
      </div>
    </footer>
  );
}
