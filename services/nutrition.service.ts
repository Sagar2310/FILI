import { getSupabaseClient, requireSessionClient } from "@/lib/supabase/client";
import type { FoodRecord } from "@/lib/nutrition/food-database";
import {
  GeneratedMealPlanSchema,
  type GenerateMealPlanRequest,
  type GeneratedMealPlan,
} from "@/lib/nutrition/schema";
import { getLocalIsoDate, getTodayDayLabel } from "@/services/workout.service";
import type { Database, DietType } from "@/types/database";

export type MealPlanRow = Database["public"]["Tables"]["meal_plans"]["Row"];
export type MealPlanDayRow = Database["public"]["Tables"]["meal_plan_days"]["Row"];
export type MealPlanItemRow = Database["public"]["Tables"]["meal_plan_items"]["Row"];
export type MealSubstitutionRow =
  Database["public"]["Tables"]["meal_substitutions"]["Row"];
export type DailyTargetsRow = Database["public"]["Tables"]["daily_targets"]["Row"];
export type NutritionPrefsRow =
  Database["public"]["Tables"]["user_nutrition_preferences"]["Row"];

export interface HydratedMealDay extends MealPlanDayRow {
  items: MealPlanItemRow[];
}

export interface HydratedMealPlan extends MealPlanRow {
  days: HydratedMealDay[];
  food_allergies?: string[];
}

const PLAN_ALLERGIES_STORAGE_PREFIX = "fili:meal-plan-allergies:";

export function saveLocalPlanAllergies(planId: string, allergies: string[]): void {
  if (typeof window === "undefined") return;
  try {
    const cleaned = Array.from(
      new Set(allergies.map((a) => a.trim()).filter(Boolean)),
    );
    window.localStorage.setItem(
      `${PLAN_ALLERGIES_STORAGE_PREFIX}${planId}`,
      JSON.stringify(cleaned),
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function loadLocalPlanAllergies(planId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(
      `${PLAN_ALLERGIES_STORAGE_PREFIX}${planId}`,
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

function mergeAllergyLists(existing: string[], incoming: string[]): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const item of [...existing, ...incoming]) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(trimmed);
    }
  }
  return merged;
}

export interface MealItemDraft {
  meal_slot: "breakfast" | "lunch" | "snack" | "dinner";
  food_id: string | null;
  name: string;
  serving_size: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source: string;
  selection_reason: string;
  alternatives: string[];
  preparation_note: string;
}

async function requireAuth() {
  return requireSessionClient("Sign in required to access nutrition plans.");
}

export const nutritionService = {
  async generatePlan(
    request: GenerateMealPlanRequest,
    options?: { signal?: AbortSignal },
  ): Promise<GeneratedMealPlan> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const client = getSupabaseClient();
    if (client) {
      const {
        data: { session },
      } = await client.auth.getSession();
      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }
    }

    const requestBody: GenerateMealPlanRequest = {
      ...request,
      ...(request.scope === "daily"
        ? { preferredDayLabel: request.preferredDayLabel ?? getTodayDayLabel() }
        : {}),
    };

    const controller = new AbortController();
    let timedOut = false;
    const timer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 50_000);
    const onExternalAbort = () => controller.abort();
    options?.signal?.addEventListener("abort", onExternalAbort, { once: true });

    let response: Response;
    try {
      response = await fetch("/api/nutrition/generate", {
        method: "POST",
        headers,
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });
    } catch (err) {
      if (timedOut) {
        throw new Error("Meal plan generation timed out. Please try again.");
      }
      if (options?.signal?.aborted) {
        const cancelErr = new Error("Generation cancelled.");
        cancelErr.name = "AbortError";
        throw cancelErr;
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
      options?.signal?.removeEventListener("abort", onExternalAbort);
    }

    const payload = (await response.json().catch(() => null)) as
      | { plan?: unknown; error?: string }
      | null;

    if (!response.ok) {
      throw new Error(
        payload?.error ||
          "Unable to generate meal plan right now. Please try again.",
      );
    }

    const parsed = GeneratedMealPlanSchema.safeParse(payload?.plan ?? payload);
    if (!parsed.success) {
      throw new Error(
        "The generated meal plan had an unexpected format. Please try again.",
      );
    }

    return parsed.data;
  },

  async loadActivePlan(): Promise<HydratedMealPlan | null> {
    const { client, user } = await requireAuth();

    // Single nested PostgREST query replaces 3 sequential network roundtrips
    const { data, error } = await client
      .from("meal_plans")
      .select("*, days:meal_plan_days(*, items:meal_plan_items(*))")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new Error(
        "Unable to load meal plan. Ensure migration 0005_nutrition_planner.sql has been applied.",
      );
    }
    if (!data) {
      return null;
    }

    const raw = data as unknown as MealPlanRow & {
      days?: Array<MealPlanDayRow & { items?: MealPlanItemRow[] }>;
    };

    const hydratedDays: HydratedMealDay[] = (raw.days ?? [])
      .filter((day) => day.user_id === user.id)
      .sort((a, b) => a.day_order - b.day_order)
      .map((day) => ({
        id: day.id,
        plan_id: day.plan_id,
        user_id: day.user_id,
        day_order: day.day_order,
        day_label: day.day_label,
        title: day.title,
        nutrition_note: day.nutrition_note,
        created_at: day.created_at,
        items: (day.items ?? [])
          .filter((item) => item.user_id === user.id)
          .sort((a, b) => a.item_order - b.item_order),
      }));

    return {
      id: raw.id,
      user_id: raw.user_id,
      name: raw.name,
      scope: raw.scope,
      diet_type: raw.diet_type,
      calorie_target: raw.calorie_target,
      protein_target_g: raw.protein_target_g,
      carbs_target_g: raw.carbs_target_g,
      fat_target_g: raw.fat_target_g,
      summary: raw.summary,
      nutrition_guidance: raw.nutrition_guidance,
      status: raw.status,
      generated_by: raw.generated_by,
      created_at: raw.created_at,
      updated_at: raw.updated_at,
      days: hydratedDays,
      food_allergies: loadLocalPlanAllergies(raw.id),
    };
  },

  async loadTargets(): Promise<DailyTargetsRow | null> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("daily_targets")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      throw new Error("Unable to load daily nutrition targets.");
    }
    return data;
  },

  async saveTargets(input: {
    calorie_target: number;
    protein_target_g: number;
    carbs_target_g: number;
    fat_target_g: number;
  }): Promise<DailyTargetsRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("daily_targets")
      .upsert(
        {
          user_id: user.id,
          calorie_target: Math.round(input.calorie_target),
          protein_target_g: Math.round(input.protein_target_g),
          carbs_target_g: Math.round(input.carbs_target_g),
          fat_target_g: Math.round(input.fat_target_g),
        },
        { onConflict: "user_id" },
      )
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not save nutrition targets.");
    }
    return data;
  },

  async saveNutritionPreferences(input: {
    diet_type: DietType;
    food_allergies: string[];
    dietary_restrictions: string[];
    food_preferences: string | null;
  }): Promise<NutritionPrefsRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("user_nutrition_preferences")
      .upsert(
        {
          user_id: user.id,
          diet_type: input.diet_type,
          food_allergies: input.food_allergies,
          dietary_restrictions: input.dietary_restrictions,
          food_preferences: input.food_preferences?.trim() || null,
        },
        { onConflict: "user_id" },
      )
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not save food preferences.");
    }
    return data;
  },

  async saveGeneratedPlan(
    generated: GeneratedMealPlan,
    request: GenerateMealPlanRequest,
    archiveExisting: boolean,
  ): Promise<HydratedMealPlan> {
    const { client, user } = await requireAuth();

    if (archiveExisting) {
      const { error: archiveError } = await client
        .from("meal_plans")
        .update({ status: "archived" })
        .eq("user_id", user.id)
        .eq("status", "active");
      if (archiveError) {
        throw new Error("Could not archive your previous active meal plan.");
      }
    }

    const { data: createdPlan, error: planError } = await client
      .from("meal_plans")
      .insert({
        user_id: user.id,
        name: generated.name,
        scope: generated.scope,
        diet_type: request.dietType,
        calorie_target: Math.round(request.calorieTarget),
        protein_target_g: Math.round(request.proteinTargetG),
        carbs_target_g: Math.round(request.carbsTargetG),
        fat_target_g: Math.round(request.fatTargetG),
        summary: generated.summary,
        nutrition_guidance: generated.nutritionGuidance,
        status: "active",
        generated_by: "ai",
      })
      .select("*")
      .single();

    if (planError || !createdPlan) {
      throw new Error(
        "Could not save meal plan. Ensure migration 0005_nutrition_planner.sql has been applied.",
      );
    }

    const dayInserts: Database["public"]["Tables"]["meal_plan_days"]["Insert"][] =
      generated.days.map((day) => ({
        plan_id: createdPlan.id,
        user_id: user.id,
        day_order: day.dayOrder,
        day_label: day.dayLabel,
        title: day.title,
        nutrition_note: day.nutritionNote,
      }));

    const { data: createdDays, error: daysError } = await client
      .from("meal_plan_days")
      .insert(dayInserts)
      .select("*");

    if (daysError || !createdDays) {
      throw new Error("Saved plan header, but failed to save meal days.");
    }

    const dayByOrder = new Map(createdDays.map((row) => [row.day_order, row]));
    const itemInserts: Database["public"]["Tables"]["meal_plan_items"]["Insert"][] =
      [];

    for (const day of generated.days) {
      const savedDay = dayByOrder.get(day.dayOrder);
      if (!savedDay) continue;

      day.items.forEach((item, idx) => {
        itemInserts.push({
          plan_day_id: savedDay.id,
          user_id: user.id,
          meal_slot: item.mealSlot,
          item_order: idx + 1,
          food_id: item.foodId ?? null,
          name: item.name,
          serving_size: item.servingSize,
          calories: Math.round(item.calories),
          protein_g: Math.round(item.proteinG * 10) / 10,
          carbs_g: Math.round(item.carbsG * 10) / 10,
          fat_g: Math.round(item.fatG * 10) / 10,
          source: item.source,
          selection_reason: item.selectionReason,
          alternatives: item.alternatives,
          preparation_note: item.preparationNote,
        });
      });
    }

    let savedItems: MealPlanItemRow[] = [];
    if (itemInserts.length > 0) {
      const { data: insertedItems, error: itemError } = await client
        .from("meal_plan_items")
        .insert(itemInserts)
        .select("*");
      if (itemError) {
        throw new Error("Saved meal plan days, but failed to save meal items.");
      }
      savedItems = insertedItems ?? [];
    }

    // Persist allergies entered in the meal plan form alongside the plan and merged into nutrition prefs
    const planAllergies = mergeAllergyLists([], request.foodAllergies ?? []);
    saveLocalPlanAllergies(createdPlan.id, planAllergies);
    if (planAllergies.length > 0) {
      try {
        const { data: existingPrefs } = await client
          .from("user_nutrition_preferences")
          .select("diet_type, food_allergies, dietary_restrictions, food_preferences")
          .eq("user_id", user.id)
          .maybeSingle();

        const mergedAllergies = mergeAllergyLists(
          existingPrefs?.food_allergies ?? [],
          planAllergies,
        );
        const mergedRestrictions = mergeAllergyLists(
          existingPrefs?.dietary_restrictions ?? [],
          request.dietaryRestrictions ?? [],
        );

        await client.from("user_nutrition_preferences").upsert(
          {
            user_id: user.id,
            diet_type: existingPrefs?.diet_type ?? request.dietType,
            food_allergies: mergedAllergies,
            dietary_restrictions: mergedRestrictions,
            food_preferences:
              existingPrefs?.food_preferences ??
              (request.foodPreferences?.trim() || null),
          },
          { onConflict: "user_id" },
        );
      } catch {
        // Non-blocking: plan allergies remain saved locally with the plan
      }
    }

    // Hydrate directly from insert responses (avoids 4 redundant reload roundtrips)
    const hydratedDays: HydratedMealDay[] = [...createdDays]
      .sort((a, b) => a.day_order - b.day_order)
      .map((day) => ({
        ...day,
        items: savedItems
          .filter((item) => item.plan_day_id === day.id)
          .sort((a, b) => a.item_order - b.item_order),
      }));

    return { ...createdPlan, days: hydratedDays, food_allergies: planAllergies };
  },

  async addMealItem(
    planDayId: string,
    draft: MealItemDraft,
    itemOrder: number,
  ): Promise<MealPlanItemRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("meal_plan_items")
      .insert({
        plan_day_id: planDayId,
        user_id: user.id,
        meal_slot: draft.meal_slot,
        item_order: Math.max(1, Math.min(30, itemOrder)),
        food_id: draft.food_id,
        name: draft.name.trim(),
        serving_size: draft.serving_size.trim(),
        calories: Math.round(draft.calories),
        protein_g: Math.round(draft.protein_g * 10) / 10,
        carbs_g: Math.round(draft.carbs_g * 10) / 10,
        fat_g: Math.round(draft.fat_g * 10) / 10,
        source: draft.source.trim() || "User entry",
        selection_reason: draft.selection_reason.trim(),
        alternatives: draft.alternatives,
        preparation_note: draft.preparation_note.trim(),
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not add meal item.");
    }
    return data;
  },

  async updateMealItem(
    itemId: string,
    draft: MealItemDraft,
  ): Promise<MealPlanItemRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("meal_plan_items")
      .update({
        meal_slot: draft.meal_slot,
        food_id: draft.food_id,
        name: draft.name.trim(),
        serving_size: draft.serving_size.trim(),
        calories: Math.round(draft.calories),
        protein_g: Math.round(draft.protein_g * 10) / 10,
        carbs_g: Math.round(draft.carbs_g * 10) / 10,
        fat_g: Math.round(draft.fat_g * 10) / 10,
        source: draft.source.trim() || "User entry",
        selection_reason: draft.selection_reason.trim(),
        alternatives: draft.alternatives,
        preparation_note: draft.preparation_note.trim(),
      })
      .eq("id", itemId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not update meal item.");
    }
    return data;
  },

  async deleteMealItem(itemId: string): Promise<void> {
    const { client, user } = await requireAuth();
    const { error } = await client
      .from("meal_plan_items")
      .delete()
      .eq("id", itemId)
      .eq("user_id", user.id);

    if (error) {
      throw new Error("Could not remove meal item.");
    }
  },

  async substituteMealItem(
    original: MealPlanItemRow,
    replacement: FoodRecord,
    reason: string,
  ): Promise<{ updatedItem: MealPlanItemRow; substitution: MealSubstitutionRow }> {
    const { client, user } = await requireAuth();

    const { data: updatedItem, error: updateError } = await client
      .from("meal_plan_items")
      .update({
        food_id: replacement.id,
        name: replacement.name,
        serving_size: replacement.servingSize,
        calories: Math.round(replacement.calories),
        protein_g: Math.round(replacement.proteinG * 10) / 10,
        carbs_g: Math.round(replacement.carbsG * 10) / 10,
        fat_g: Math.round(replacement.fatG * 10) / 10,
        source: replacement.source,
        selection_reason: reason,
        alternatives: replacement.alternatives,
      })
      .eq("id", original.id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateError || !updatedItem) {
      throw new Error("Could not save meal substitution.");
    }

    const { data: substitution, error: subError } = await client
      .from("meal_substitutions")
      .insert({
        user_id: user.id,
        plan_item_id: original.id,
        original_name: original.name,
        substitute_name: replacement.name,
        reason,
        calories: Math.round(replacement.calories),
        protein_g: Math.round(replacement.proteinG * 10) / 10,
        carbs_g: Math.round(replacement.carbsG * 10) / 10,
        fat_g: Math.round(replacement.fatG * 10) / 10,
      })
      .select("*")
      .single();

    if (subError || !substitution) {
      throw new Error("Updated meal item, but could not log substitution history.");
    }

    return { updatedItem, substitution };
  },

  async loadSubstitutions(): Promise<MealSubstitutionRow[]> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("meal_substitutions")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      throw new Error("Unable to load meal substitution history.");
    }
    return data ?? [];
  },

  async logPlannedItemToTracker(item: MealPlanItemRow): Promise<void> {
    const { client, user } = await requireAuth();
    const { error } = await client.from("meal_logs").insert({
      user_id: user.id,
      logged_date: getLocalIsoDate(),
      meal_slot: item.meal_slot,
      title: `${item.name} (${item.serving_size})`.slice(0, 160),
      calories: Math.round(item.calories),
      protein_g: Math.round(item.protein_g * 10) / 10,
      carbs_g: Math.round(item.carbs_g * 10) / 10,
      fat_g: Math.round(item.fat_g * 10) / 10,
    });

    if (error) {
      throw new Error("Could not log this meal to today's tracker.");
    }
  },
};
