import { useState, type FormEvent } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";
import { useAppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";
import { authService } from "@/services/auth.service";

export default function ResetPasswordPage() {
  const { navigate } = useAppRoute();
  const { isConfigured, user, loading, isRecoveryMode, clearRecoveryMode } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const hasRecoveryError =
    typeof window !== "undefined" &&
    /(?:^|[#&?])(error=|error_code=otp_expired|error_description=)/i.test(
      `${window.location.hash}${window.location.search}`,
    );
  const linkInvalid =
    isConfigured && !loading && !updated && (hasRecoveryError || (!user && !isRecoveryMode));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!isConfigured || !user) {
      setError(
        "Link invalid or expired. Request a new password reset email to continue.",
      );
      return;
    }

    setSubmitting(true);
    const result = await authService.updatePassword(password);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "Unable to update password.");
      return;
    }

    clearRecoveryMode();
    setUpdated(true);
  };

  return (
    <section className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-6xl items-center justify-center px-6 py-16">
      <div className="w-full max-w-md animate-fade-up">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">
              {linkInvalid ? "Link invalid or expired" : "Choose a new password"}
            </CardTitle>
            <CardDescription>
              {linkInvalid
                ? "This password reset link is missing, invalid, or has already expired."
                : "Use at least 8 characters to secure your FILI account."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {!isConfigured && <SupabaseSetupNotice />}

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Verifying reset link…</span>
              </div>
            ) : linkInvalid ? (
              <div className="space-y-4 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                  <div>
                    <p className="font-medium text-foreground">
                      Link invalid or expired
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Request a fresh password reset email and open the latest link
                      sent to your inbox.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    className="flex-1"
                    onClick={() => navigate("/forgot-password")}
                  >
                    Request a new link
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate("/login")}
                  >
                    Back to login
                  </Button>
                </div>
              </div>
            ) : updated ? (
              <div className="space-y-4 rounded-lg border border-border bg-accent/50 p-4 text-sm">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-medium text-foreground">
                      Password updated
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Your new password is active. Continue to your dashboard.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => navigate("/dashboard")}
                >
                  Open dashboard
                  <ArrowRight />
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-2">
                  <Label htmlFor="new-password">New password</Label>
                  <Input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-new-password">
                    Confirm new password
                  </Label>
                  <Input
                    id="confirm-new-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Repeat new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>

                {error && (
                  <p className="text-xs font-medium text-destructive" role="alert">
                    {error}
                  </p>
                )}

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting && <Loader2 className="animate-spin" />}
                  Update password
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
