import { Moon, Sun } from "lucide-react";
import { useAppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";
import type { Theme } from "@/hooks/use-theme";

interface MarketingFooterProps {
  theme: Theme;
  onToggleTheme: () => void;
}

export function MarketingFooter({ theme, onToggleTheme }: MarketingFooterProps) {
  const { navigate } = useAppRoute();
  const { user, isConfigured } = useAuth();
  const isSignedIn = Boolean(user && isConfigured);

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto max-w-6xl px-6 py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate("/");
              }}
              className="font-display text-lg font-bold tracking-tight text-foreground"
            >
              FILI
            </a>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Structured training, daily nutrition, recovery logs, and
              AI-assisted coaching inside one quiet, dependable workspace.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h3 className="text-xs font-semibold text-foreground">Product</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <a
                    href="/#features"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate("/", "features");
                    }}
                    className="transition-colors hover:text-foreground"
                  >
                    Features
                  </a>
                </li>
                <li>
                  <a
                    href="/#how-it-works"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate("/", "how-it-works");
                    }}
                    className="transition-colors hover:text-foreground"
                  >
                    How it works
                  </a>
                </li>
                <li>
                  <a
                    href="/#ai-coach"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate("/", "ai-coach");
                    }}
                    className="transition-colors hover:text-foreground"
                  >
                    AI Coach
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-foreground">Workspace</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                <li>
                  <a
                    href="/dashboard"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate("/dashboard");
                    }}
                    className="transition-colors hover:text-foreground"
                  >
                    {isSignedIn ? "Dashboard" : "Workspace preview"}
                  </a>
                </li>
                <li>
                  <a
                    href="/onboarding"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate("/onboarding");
                    }}
                    className="transition-colors hover:text-foreground"
                  >
                    Onboarding
                  </a>
                </li>
                <li>
                  <a
                    href="/dashboard/progress"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate("/dashboard/progress");
                    }}
                    className="transition-colors hover:text-foreground"
                  >
                    Progress Analytics
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-foreground">Account</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                {!isSignedIn && (
                  <>
                    <li>
                      <a
                        href="/login"
                        onClick={(e) => {
                          e.preventDefault();
                          navigate("/login");
                        }}
                        className="transition-colors hover:text-foreground"
                      >
                        Log in
                      </a>
                    </li>
                    <li>
                      <a
                        href="/register"
                        onClick={(e) => {
                          e.preventDefault();
                          navigate("/register");
                        }}
                        className="transition-colors hover:text-foreground"
                      >
                        Create account
                      </a>
                    </li>
                  </>
                )}
                {isSignedIn && (
                  <li>
                    <a
                      href="/dashboard/settings"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate("/dashboard/settings");
                      }}
                      className="transition-colors hover:text-foreground"
                    >
                      Settings
                    </a>
                  </li>
                )}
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
          <p>© {new Date().getFullYear()} FILI. All rights reserved.</p>
          <p>Structured training, nutrition, and recovery tracking.</p>
        </div>
      </div>
    </footer>
  );
}
