import type { AuthError } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase/client";

export interface AuthActionResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
  needsEmailVerification?: boolean;
}

function getSafeRedirectUrl(path = ""): string {
  if (typeof window === "undefined") {
    return "";
  }
  if (!path) {
    return window.location.origin;
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${window.location.origin}${normalized}`;
}

export function mapAuthError(error: AuthError | Error | unknown): string {
  const message =
    error instanceof Error ? error.message : String(error ?? "Authentication error");
  const lower = message.toLowerCase();

  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password. Please try again.";
  }
  if (lower.includes("email not confirmed")) {
    return "Please verify your email address before signing in. You can resend the confirmation link below.";
  }
  if (lower.includes("user already registered") || lower.includes("already exists")) {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (lower.includes("provider is not enabled")) {
    return "Google sign-in is not enabled yet in your Supabase project settings.";
  }
  if (lower.includes("password should be at least")) {
    return "Choose a stronger password of at least 8 characters.";
  }
  return message;
}

function requireClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.",
    );
  }
  return client;
}

export const authService = {
  async signUpWithEmail(params: {
    email: string;
    password: string;
    fullName: string;
  }): Promise<AuthActionResult> {
    try {
      const client = requireClient();
      const { data, error } = await client.auth.signUp({
        email: params.email.trim(),
        password: params.password,
        options: {
          emailRedirectTo: getSafeRedirectUrl("/dashboard"),
          data: {
            full_name: params.fullName.trim(),
          },
        },
      });
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }

      // Supabase returns an empty identities array if the email already exists with obfuscation enabled
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        return {
          ok: false,
          error: "An account with this email already exists. Try signing in instead.",
        };
      }

      return {
        ok: true,
        needsEmailVerification: !data.session,
      };
    } catch (err) {
      return { ok: false, error: mapAuthError(err) };
    }
  },

  async signInWithEmail(params: {
    email: string;
    password: string;
  }): Promise<AuthActionResult> {
    try {
      const client = requireClient();
      const { error } = await client.auth.signInWithPassword({
        email: params.email.trim(),
        password: params.password,
      });
      if (error) {
        return {
          ok: false,
          error: mapAuthError(error),
          needsEmailVerification: error.message.toLowerCase().includes("email not confirmed"),
        };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapAuthError(err) };
    }
  },

  async signInWithGoogle(): Promise<AuthActionResult> {
    try {
      const client = requireClient();
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: getSafeRedirectUrl(),
        },
      });
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapAuthError(err) };
    }
  },

  async signOut(): Promise<AuthActionResult> {
    try {
      const client = requireClient();
      const { error } = await client.auth.signOut();
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapAuthError(err) };
    }
  },

  async sendPasswordResetEmail(email: string): Promise<AuthActionResult> {
    try {
      const client = requireClient();
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: getSafeRedirectUrl("/reset-password"),
      });
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapAuthError(err) };
    }
  },

  async updatePassword(newPassword: string): Promise<AuthActionResult> {
    try {
      const client = requireClient();
      const { error } = await client.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapAuthError(err) };
    }
  },

  async resendVerificationEmail(email: string): Promise<AuthActionResult> {
    try {
      const client = requireClient();
      const { error } = await client.auth.resend({
        type: "signup",
        email: email.trim(),
        options: {
          emailRedirectTo: getSafeRedirectUrl("/dashboard"),
        },
      });
      if (error) {
        return { ok: false, error: mapAuthError(error) };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapAuthError(err) };
    }
  },
};
