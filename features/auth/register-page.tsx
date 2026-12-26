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
import { Separator } from "@/components/ui/separator";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";
import { useAppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";
import { authService } from "@/services/auth.service";

export default function RegisterPage() {
  const { navigate } = useAppRoute();
  const { isConfigured } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setResendMessage(null);

    if (fullName.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!isConfigured) {
      setError(
        "Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local to register.",
      );
      return;
    }

    setSubmitting(true);
    const result = await authService.signUpWithEmail({
      email,
      password,
      fullName,
    });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? "Unable to create account.");
      return;
    }

    if (result.needsEmailVerification) {
      setVerificationSent(true);
      return;
    }

    navigate("/onboarding");
  };

  const handleGoogleSignIn = async () => {
    setError(null);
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

  const handleResend = async () => {
    setSubmitting(true);
    setResendMessage(null);
    const result = await authService.resendVerificationEmail(email);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "Unable to resend verification email.");
      return;
    }
    setResendMessage("Confirmation email resent.");
  };

  return (
    <section className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-6xl items-center justify-center px-6 py-16">
      <div className="w-full max-w-md animate-fade-up">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Create your account</CardTitle>
            <CardDescription>
              Start tracking training, nutrition, and daily recovery privately.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {!isConfigured && <SupabaseSetupNotice />}

            {verificationSent ? (
              <div className="space-y-4 rounded-lg border border-border bg-accent/50 p-4 text-sm">
                <div className="flex items-start gap-3">
                  <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-medium text-foreground">
                      Verify your email address
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      We sent a confirmation link to{" "}
                      <span className="font-medium text-foreground">
                        {email.trim()}
                      </span>
                      . Open the link to activate your account before signing in.
                    </p>
                  </div>
                </div>
                {error && (
                  <p className="text-xs font-medium text-destructive" role="alert">
                    {error}
                  </p>
                )}
                {resendMessage && (
                  <p className="text-xs font-medium text-primary" role="status">
                    {resendMessage}
                  </p>
                )}
                <div className="flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submitting}
                    onClick={handleResend}
                  >
                    {submitting && <Loader2 className="animate-spin" />}
                    Resend confirmation email
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => navigate("/login")}
                  >
                    <ArrowLeft />
                    Back to login
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <div className="space-y-2">
                    <Label htmlFor="register-name">Full name</Label>
                    <Input
                      id="register-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Alex Sharma"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="register-email">Email address</Label>
                    <Input
                      id="register-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="register-password">Password</Label>
                    <Input
                      id="register-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Minimum 8 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="register-confirm">Confirm password</Label>
                    <Input
                      id="register-confirm"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Repeat password"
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
                    Create account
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
              </>
            )}

            <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
              <span>Already have an account?</span>
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="font-medium text-primary hover:underline cursor-pointer"
              >
                Log in
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
