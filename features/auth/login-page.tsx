import { useState, type FormEvent } from "react";
import { Loader2, MailCheck } from "lucide-react";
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
import { Separator } from "@/components/ui/separator";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";
import { useAppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";
import { authService } from "@/services/auth.service";

export default function LoginPage() {
  const { navigate } = useAppRoute();
  const { isConfigured, user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [showResend, setShowResend] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setEmailError(null);
    setError(null);
    setInfoMessage(null);
    setShowResend(false);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Enter your password (at least 6 characters).");
      return;
    }
    if (!isConfigured) {
      setError(
        "Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local to sign in.",
      );
      return;
    }

    setSubmitting(true);
    const result = await authService.signInWithEmail({ email, password });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "Unable to sign in.");
      if (result.needsEmailVerification) {
        setShowResend(true);
      }
      return;
    }

    navigate("/dashboard");
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfoMessage(null);
    if (!isConfigured) {
      setError(
        "Supabase is not configured yet. Add your project keys in .env.local first.",
      );
      return;
    }
    setGoogleLoading(true);
    const result = await authService.signInWithGoogle();
    setGoogleLoading(false);
    if (!result.ok) {
      setError(result.error ?? "Unable to start Google sign-in.");
    }
  };

  const handleResendVerification = async () => {
    if (!email.trim()) {
      return;
    }
    setSubmitting(true);
    const result = await authService.resendVerificationEmail(email);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "Unable to resend verification email.");
      return;
    }
    setShowResend(false);
    setInfoMessage("Verification email sent. Check your inbox to confirm your account.");
  };

  if (user && isConfigured) {
    return (
      <section className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-md items-center px-6 py-16">
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Already signed in</CardTitle>
            <CardDescription>
              Signed in as {user.email}. Continue to your workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" onClick={() => navigate("/dashboard")}>
              Go to dashboard
            </Button>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-6xl items-center justify-center px-6 py-16">
      <div className="w-full max-w-md animate-fade-up">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Log in to FILI</CardTitle>
            <CardDescription>
              Sign in to access your workouts, nutrition logs, and private profile.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {!isConfigured && <SupabaseSetupNotice />}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="login-email">Email address</Label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  aria-invalid={Boolean(emailError)}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(null);
                  }}
                />
                {emailError && (
                  <p className="text-xs font-medium text-destructive" role="alert">
                    {emailError}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="login-password">Password</Label>
                  <button
                    type="button"
                    onClick={() => navigate("/forgot-password")}
                    className="text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {error && (
                <p className="text-xs font-medium text-destructive" role="alert">
                  {error}
                </p>
              )}

              {showResend && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={submitting}
                  onClick={handleResendVerification}
                >
                  <MailCheck />
                  Resend verification email
                </Button>
              )}

              {infoMessage && (
                <p className="text-xs font-medium text-primary" role="status">
                  {infoMessage}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && <Loader2 className="animate-spin" />}
                Sign in
              </Button>
            </form>

            <div className="flex items-center gap-3">
              <Separator className="flex-1" />
              <span className="text-xs text-muted-foreground">or</span>
              <Separator className="flex-1" />
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={googleLoading}
              onClick={handleGoogleSignIn}
            >
              {googleLoading && <Loader2 className="animate-spin" />}
              Continue with Google
            </Button>

            <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
              <span>New to FILI?</span>
              <button
                type="button"
                onClick={() => navigate("/register")}
                className="font-medium text-primary hover:underline cursor-pointer"
              >
                Create an account
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
