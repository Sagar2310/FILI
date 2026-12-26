/**
 * Runtime environment configuration reader.
 * Reads only public client-safe variables (VITE_* in Vite preview runtime).
 * Never read or expose private server secrets (e.g., GEMINI_API_KEY or
 * SUPABASE_SERVICE_ROLE_KEY) in client bundles.
 */
export interface PublicEnvConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  isSupabaseConfigured: boolean;
}

export function getPublicEnv(): PublicEnvConfig {
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? "").trim();
  const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim();

  const hasRealUrl =
    supabaseUrl.length > 0 &&
    supabaseUrl !== "YOUR_SUPABASE_URL" &&
    /^https?:\/\//i.test(supabaseUrl);

  const hasRealKey =
    supabaseAnonKey.length > 0 && supabaseAnonKey !== "YOUR_SUPABASE_ANON_KEY";

  return {
    supabaseUrl,
    supabaseAnonKey,
    isSupabaseConfigured: hasRealUrl && hasRealKey,
  };
}
