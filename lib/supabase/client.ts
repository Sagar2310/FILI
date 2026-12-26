import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

let browserClient: SupabaseClient<Database> | null = null;

/**
 * Returns a memoized browser Supabase client when VITE_SUPABASE_URL and
 * VITE_SUPABASE_ANON_KEY are configured in .env.local.
 * Returns null instead of throwing or mocking when credentials are absent.
 */
export function getSupabaseClient(): SupabaseClient<Database> | null {
  const { supabaseUrl, supabaseAnonKey, isSupabaseConfigured } = getPublicEnv();

  if (!isSupabaseConfigured) {
    return null;
  }

  if (!browserClient) {
    browserClient = createClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return browserClient;
}

/**
 * Fast client-side auth lookup using Supabase's locally cached session JWT
 * (auto-refreshed when expired) instead of issuing a remote /auth/v1/user
 * HTTPS roundtrip before every single database query.
 * Every PostgREST call is still cryptographically enforced by Row Level Security.
 */
export async function requireSessionClient(
  errorMessage = "Sign in required to access your account data.",
): Promise<{ client: SupabaseClient<Database>; user: User }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("Supabase is not configured.");
  }

  const {
    data: { session },
    error,
  } = await client.auth.getSession();

  if (error || !session?.user) {
    throw new Error(errorMessage);
  }

  return { client, user: session.user };
}

export function isSupabaseConfigured(): boolean {
  return getPublicEnv().isSupabaseConfigured;
}
