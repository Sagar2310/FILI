import { useState, type FormEvent } from "react";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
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

export default function ForgotPasswordPage() {
  const { navigate } = useAppRoute();
  const { isConfigured } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }

    if (!isConfigured) {
      setError(
        "Supabase is not configured yet. Add your project keys in .env.local to send reset emails.",
      );
      return;
    }

    setSubmitting(true);
    const result = await authService.sendPasswordResetEmail(email);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "Unable to send password reset email.");
      return;
    }

    setSent(true);
  };

  return (
    <section className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-6xl items-center justify-center px-6 py-16">
      <div className="w-full max-w-md animate-fade-up">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Reset password</CardTitle>
            <CardDescription>
              Enter your account email and we will send a recovery link.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {!isConfigured && <SupabaseSetupNotice />}

            {sent ? (
              <div className="space-y-4 rounded-lg border border-border bg-accent/50 p-4 text-sm">
                <div className="flex items-start gap-3">
                  <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-medium text-foreground">
                      Check your inbox
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      If an account exists for{" "}
                      <span className="font-medium text-foreground">
                        {email.trim()}
                      </span>
                      , a password reset link has been sent.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => navigate("/login")}
                >
                  <ArrowLeft />
                  Return to login
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-2">
                  <Label htmlFor="reset-email">Email address</Label>
                  <Input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                {error && (
                  <p className="text-xs font-medium text-destructive" role="alert">
                    {error}
                  </p>
                )}

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting && <Loader2 className="animate-spin" />}
                  Send reset link
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  className="w-full"
                  onClick={() => navigate("/login")}
                >
                  <ArrowLeft />
                  Back to login
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
