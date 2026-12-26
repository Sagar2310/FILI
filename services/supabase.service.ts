import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

/**
 * Service boundary for Supabase operations.
 * Add real queries here in Module 2+ once your Supabase project is connected.
 * Intentionally avoids mock data or simulated backend responses.
 */
export const supabaseService = {
  isConfigured(): boolean {
    return isSupabaseConfigured();
  },

  requireClient() {
    const client = getSupabaseClient();
    if (!client) {
      throw new Error(
        "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.",
      );
    }
    return client;
  },
};
