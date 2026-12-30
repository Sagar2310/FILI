import { useState, type MouseEvent } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppRoute, type AppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";

const NAV_LINKS = [
  { label: "Features", sectionId: "features" },
  { label: "How it works", sectionId: "how-it-works" },
  { label: "Benefits", sectionId: "benefits" },
  { label: "AI Coach", sectionId: "ai-coach" },
];

export function MarketingHeader() {
  const { navigate } = useAppRoute();
  const { user, isConfigured } = useAuth();
  const isSignedIn = Boolean(user && isConfigured);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (
    event: MouseEvent<HTMLAnchorElement>,
    target: AppRoute,
    sectionId?: string,
  ) => {
    event.preventDefault();
    setMobileOpen(false);
    navigate(target, sectionId);
  };

  return (
    <header className="fili-glass sticky top-0 z-30 border-b border-border bg-background/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
        <a
          href="/"
          onClick={(e) => handleNavClick(e, "/")}
          className="font-display text-lg font-extrabold tracking-tight text-foreground whitespace-nowrap shrink-0"
        >
          FILI
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.sectionId}
              href={`/#${link.sectionId}`}
              onClick={(e) => handleNavClick(e, "/", link.sectionId)}
              className="text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground whitespace-nowrap shrink-0"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {isSignedIn ? (
            <Button
              type="button"
              size="sm"
              onClick={() => navigate("/dashboard")}
              className="hidden sm:inline-flex"
            >
              Open dashboard
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => navigate("/login")}
                className="hidden sm:inline-flex"
              >
                Log in
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => navigate("/register")}
                className="hidden sm:inline-flex"
              >
                Get started
              </Button>
            </>
          )}
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border text-foreground transition-colors hover:bg-muted md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-background px-6 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <a
                key={link.sectionId}
                href={`/#${link.sectionId}`}
                onClick={(e) => handleNavClick(e, "/", link.sectionId)}
                className="rounded-md px-3 py-2.5 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
            {isSignedIn ? (
              <Button
                type="button"
                className="mt-2 w-full"
                onClick={() => {
                  setMobileOpen(false);
                  navigate("/dashboard");
                }}
              >
                Open dashboard
              </Button>
            ) : (
              <>
                <a
                  href="/login"
                  onClick={(e) => handleNavClick(e, "/login")}
                  className="rounded-md px-3 py-2.5 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  Log in
                </a>
                <Button
                  type="button"
                  className="mt-2 w-full"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate("/register");
                  }}
                >
                  Get started
                </Button>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
