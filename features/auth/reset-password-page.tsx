import { useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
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
  const { isConfigured, user, clearRecoveryMode } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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
        "Open the password recovery link sent to your email before setting a new password.",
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
            <CardTitle className="text-2xl">Choose a new password</CardTitle>
            <CardDescription>
              Use at least 8 characters to secure your FILI account.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {!isConfigured && <SupabaseSetupNotice />}

            {updated ? (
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
