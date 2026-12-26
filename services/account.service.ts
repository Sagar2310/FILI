import { requireSessionClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];
export type LifestyleRow = Database["public"]["Tables"]["user_lifestyle"]["Row"];
export type LifestyleUpdate = Database["public"]["Tables"]["user_lifestyle"]["Update"];
export type NutritionPrefsRow = Database["public"]["Tables"]["user_nutrition_preferences"]["Row"];
export type NutritionPrefsUpdate = Database["public"]["Tables"]["user_nutrition_preferences"]["Update"];
export type SafetyProfileRow = Database["public"]["Tables"]["user_safety_profiles"]["Row"];
export type SafetyProfileUpdate = Database["public"]["Tables"]["user_safety_profiles"]["Update"];
export type PreferencesRow = Database["public"]["Tables"]["user_preferences"]["Row"];
export type PreferencesUpdate = Database["public"]["Tables"]["user_preferences"]["Update"];
export type AccountSettingsRow = Database["public"]["Tables"]["account_settings"]["Row"];
export type AccountSettingsUpdate = Database["public"]["Tables"]["account_settings"]["Update"];

export interface AccountSnapshot {
  profile: ProfileRow | null;
  lifestyle: LifestyleRow | null;
  nutritionPreferences: NutritionPrefsRow | null;
  safetyProfile: SafetyProfileRow | null;
  preferences: PreferencesRow | null;
  settings: AccountSettingsRow | null;
}

export interface CompleteOnboardingPayload {
  profile: ProfileUpdate;
  lifestyle: LifestyleUpdate;
  nutritionPreferences: NutritionPrefsUpdate;
  safetyProfile: SafetyProfileUpdate;
  preferredUnitSystem?: "metric" | "imperial";
}

const SNAPSHOT_TTL_MS = 30_000;
let cachedSnapshot: { userId: string; expiresAt: number; data: AccountSnapshot } | null =
  null;

export function clearAccountSnapshotCache() {
  cachedSnapshot = null;
}

async function requireAuthenticatedClient() {
  return requireSessionClient("You must be signed in to access your account data.");
}

export const accountService = {
  async getSnapshot(forceRefresh = false): Promise<AccountSnapshot> {
    const { client, user } = await requireAuthenticatedClient();

    if (
      !forceRefresh &&
      cachedSnapshot &&
      cachedSnapshot.userId === user.id &&
      cachedSnapshot.expiresAt > Date.now()
    ) {
      return cachedSnapshot.data;
    }

    const [
      profileRes,
      lifestyleRes,
      nutritionRes,
      safetyRes,
      prefsRes,
      settingsRes,
    ] = await Promise.all([
      client.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      client
        .from("user_lifestyle")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("user_nutrition_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("user_safety_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("user_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("account_settings")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    if (profileRes.error) {
      throw new Error("Unable to load profile details.");
    }
    if (lifestyleRes.error) {
      throw new Error("Unable to load lifestyle profile.");
    }
    if (nutritionRes.error) {
      throw new Error("Unable to load nutrition preferences.");
    }
    if (safetyRes.error) {
      throw new Error("Unable to load safety profile.");
    }
    if (prefsRes.error) {
      throw new Error("Unable to load user preferences.");
    }
    if (settingsRes.error) {
      throw new Error("Unable to load account settings.");
    }

    const snapshot: AccountSnapshot = {
      profile: profileRes.data,
      lifestyle: lifestyleRes.data,
      nutritionPreferences: nutritionRes.data,
      safetyProfile: safetyRes.data,
      preferences: prefsRes.data,
      settings: settingsRes.data,
    };

    cachedSnapshot = {
      userId: user.id,
      expiresAt: Date.now() + SNAPSHOT_TTL_MS,
      data: snapshot,
    };

    return snapshot;
  },

  async updateProfile(update: ProfileUpdate): Promise<ProfileRow> {
    const { client, user } = await requireAuthenticatedClient();

    const payload: Database["public"]["Tables"]["profiles"]["Insert"] = {
      id: user.id,
      email: user.email ?? update.email ?? null,
      full_name: update.full_name,
      date_of_birth: update.date_of_birth,
      age_years: update.age_years,
      gender: update.gender,
      goal_focus: update.goal_focus,
      fitness_goals: update.fitness_goals,
      experience_level: update.experience_level,
      height_cm: update.height_cm,
      weight_kg: update.weight_kg,
      target_weight_kg: update.target_weight_kg,
      weekly_days: update.weekly_days,
      timezone: update.timezone,
    };

    const { data, error } = await client
      .from("profiles")
      .upsert(payload, { onConflict: "id" })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Failed to save profile changes.");
    }
    clearAccountSnapshotCache();
    return data;
  },

  async updatePreferences(update: PreferencesUpdate): Promise<PreferencesRow> {
    const { client, user } = await requireAuthenticatedClient();

    const payload: Database["public"]["Tables"]["user_preferences"]["Insert"] = {
      user_id: user.id,
      unit_system: update.unit_system,
      theme_preference: update.theme_preference,
      weekly_digest_enabled: update.weekly_digest_enabled,
      workout_reminders_enabled: update.workout_reminders_enabled,
    };

    const { data, error } = await client
      .from("user_preferences")
      .upsert(payload, { onConflict: "user_id" })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Failed to save preferences.");
    }
    clearAccountSnapshotCache();
    return data;
  },

  async updateAccountSettings(
    update: AccountSettingsUpdate,
  ): Promise<AccountSettingsRow> {
    const { client, user } = await requireAuthenticatedClient();

    const payload: Database["public"]["Tables"]["account_settings"]["Insert"] = {
      user_id: user.id,
      onboarding_completed: update.onboarding_completed,
      privacy_level: update.privacy_level,
      data_export_requested_at: update.data_export_requested_at,
    };

    const { data, error } = await client
      .from("account_settings")
      .upsert(payload, { onConflict: "user_id" })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Failed to save account settings.");
    }
    clearAccountSnapshotCache();
    return data;
  },

  /**
   * Idempotently persists all 6 onboarding steps using 1-to-1 primary key upserts
   * so re-running onboarding updates the existing profile instead of creating duplicates.
   */
  async saveCompleteOnboarding(
    payload: CompleteOnboardingPayload,
  ): Promise<AccountSnapshot> {
    const { client, user } = await requireAuthenticatedClient();

    const profileInsert: Database["public"]["Tables"]["profiles"]["Insert"] = {
      id: user.id,
      email: user.email ?? null,
      full_name: payload.profile.full_name,
      date_of_birth: payload.profile.date_of_birth,
      age_years: payload.profile.age_years,
      gender: payload.profile.gender,
      goal_focus: payload.profile.goal_focus,
      fitness_goals: payload.profile.fitness_goals ?? [],
      experience_level: payload.profile.experience_level,
      height_cm: payload.profile.height_cm,
      weight_kg: payload.profile.weight_kg,
      target_weight_kg: payload.profile.target_weight_kg,
      weekly_days: payload.profile.weekly_days ?? 4,
      timezone:
        payload.profile.timezone ??
        Intl.DateTimeFormat().resolvedOptions().timeZone,
    };

    const lifestyleInsert: Database["public"]["Tables"]["user_lifestyle"]["Insert"] =
      {
        user_id: user.id,
        occupation: payload.lifestyle.occupation,
        working_hours_per_week: payload.lifestyle.working_hours_per_week,
        daily_activity_level: payload.lifestyle.daily_activity_level,
        preferred_workout_time: payload.lifestyle.preferred_workout_time,
        available_workout_duration_min:
          payload.lifestyle.available_workout_duration_min,
        available_workout_days: payload.lifestyle.available_workout_days ?? [],
        workout_environment: payload.lifestyle.workout_environment,
      };

    const nutritionInsert: Database["public"]["Tables"]["user_nutrition_preferences"]["Insert"] =
      {
        user_id: user.id,
        diet_type: payload.nutritionPreferences.diet_type,
        food_allergies: payload.nutritionPreferences.food_allergies ?? [],
        dietary_restrictions:
          payload.nutritionPreferences.dietary_restrictions ?? [],
        food_preferences: payload.nutritionPreferences.food_preferences,
      };

    const safetyInsert: Database["public"]["Tables"]["user_safety_profiles"]["Insert"] =
      {
        user_id: user.id,
        injuries: payload.safetyProfile.injuries,
        exercise_limitations: payload.safetyProfile.exercise_limitations,
        health_restrictions: payload.safetyProfile.health_restrictions,
      };

    const prefsInsert: Database["public"]["Tables"]["user_preferences"]["Insert"] =
      {
        user_id: user.id,
        unit_system: payload.preferredUnitSystem ?? "metric",
      };

    const settingsInsert: Database["public"]["Tables"]["account_settings"]["Insert"] =
      {
        user_id: user.id,
        onboarding_completed: true,
      };

    const [
      profileRes,
      lifestyleRes,
      nutritionRes,
      safetyRes,
      prefsRes,
      settingsRes,
    ] = await Promise.all([
      client
        .from("profiles")
        .upsert(profileInsert, { onConflict: "id" })
        .select("*")
        .single(),
      client
        .from("user_lifestyle")
        .upsert(lifestyleInsert, { onConflict: "user_id" })
        .select("*")
        .single(),
      client
        .from("user_nutrition_preferences")
        .upsert(nutritionInsert, { onConflict: "user_id" })
        .select("*")
        .single(),
      client
        .from("user_safety_profiles")
        .upsert(safetyInsert, { onConflict: "user_id" })
        .select("*")
        .single(),
      client
        .from("user_preferences")
        .upsert(prefsInsert, { onConflict: "user_id" })
        .select("*")
        .single(),
      client
        .from("account_settings")
        .upsert(settingsInsert, { onConflict: "user_id" })
        .select("*")
        .single(),
    ]);

    const firstError =
      profileRes.error ??
      lifestyleRes.error ??
      nutritionRes.error ??
      safetyRes.error ??
      prefsRes.error ??
      settingsRes.error;

    if (firstError) {
      throw new Error("Failed to save onboarding profile. Please try again.");
    }

    const snapshot: AccountSnapshot = {
      profile: profileRes.data,
      lifestyle: lifestyleRes.data,
      nutritionPreferences: nutritionRes.data,
      safetyProfile: safetyRes.data,
      preferences: prefsRes.data,
      settings: settingsRes.data,
    };
    cachedSnapshot = {
      userId: user.id,
      expiresAt: Date.now() + SNAPSHOT_TTL_MS,
      data: snapshot,
    };
    return snapshot;
  },
};
