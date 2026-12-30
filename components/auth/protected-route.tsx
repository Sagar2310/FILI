import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";
import { useAuth } from "@/hooks/use-auth";
import { useAppRoute } from "@/hooks/use-app-route";
import { accountService } from "@/services/account.service";

interface ProtectedRouteProps {
  children: ReactNode;
  requireOnboarding?: boolean;
}

export function ProtectedRoute({
  children,
  requireOnboarding = true,
}: ProtectedRouteProps) {
  const { user, loading, isConfigured } = useAuth();
  const { route, navigate } = useAppRoute();
  const [allowUnconfiguredPreview, setAllowUnconfiguredPreview] = useState(false);
  const [checkingOnboarding, setCheckingOnboarding] = useState(false);
  const [onboardingCheckedFor, setOnboardingCheckedFor] = useState<string | null>(
    null,
  );

  const shouldCheckOnboarding =
    Boolean(isConfigured && user && requireOnboarding) && route !== "/onboarding";

  useEffect(() => {
    if (!shouldCheckOnboarding || !user) {
      setCheckingOnboarding(false);
      return;
    }
    if (onboardingCheckedFor === user.id) {
      return;
    }

    let cancelled = false;
    setCheckingOnboarding(true);
    accountService
      .getSnapshot()
      .then((snap) => {
        if (cancelled) return;
        if (!snap.settings?.onboarding_completed) {
          navigate("/onboarding", undefined, { replace: true });
          return;
        }
        setOnboardingCheckedFor(user.id);
      })
      .catch(() => {
        // Allow page to load and surface its own error banner if snapshot fetch fails
        if (!cancelled) {
          setOnboardingCheckedFor(user.id);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingOnboarding(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [navigate, onboardingCheckedFor, shouldCheckOnboarding, user]);

  if (loading || (shouldCheckOnboarding && checkingOnboarding)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{loading ? "Verifying session…" : "Loading workspace…"}</span>
        </div>
      </div>
    );
  }

  // When Supabase IS configured, strictly enforce authentication.
  if (isConfigured && !user) {
    return (
      <section className="mx-auto flex min-h-[65vh] max-w-lg items-center px-6 py-16">
        <Card className="w-full">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle>Sign in required</CardTitle>
            <CardDescription>
              This workspace page is protected. Sign in with your FILI account to
              access your private profile, settings, and logs.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button onClick={() => navigate("/login")}>
              Go to login
              <ArrowRight />
            </Button>
            <Button variant="outline" onClick={() => navigate("/register")}>
              Create account
            </Button>
          </CardContent>
        </Card>
      </section>
    );
  }

  // When Supabase keys are not yet configured, require explicit preview acknowledgment.
  if (!isConfigured && !allowUnconfiguredPreview) {
    return (
      <section className="mx-auto flex min-h-[65vh] max-w-lg items-center px-6 py-16">
        <Card className="w-full">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle>Connect Supabase to protect this route</CardTitle>
            <CardDescription>
              Authentication is wired and active once your project keys are
              configured. Until then, you can explicitly open the sample UI
              preview.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <SupabaseSetupNotice />
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => navigate("/login")}>Back to login</Button>
              <Button
                variant="outline"
                onClick={() => setAllowUnconfiguredPreview(true)}
              >
                Open sample UI preview
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    );
  }

  return <>{children}</>;
}
