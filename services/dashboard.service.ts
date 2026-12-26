import { requireSessionClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

export type DailyTargetsRow = Database["public"]["Tables"]["daily_targets"]["Row"];
export type MealLogRow = Database["public"]["Tables"]["meal_logs"]["Row"];
export type WaterLogRow = Database["public"]["Tables"]["water_logs"]["Row"];
export type WeightLogRow = Database["public"]["Tables"]["weight_logs"]["Row"];
export type WorkoutSessionRow = Database["public"]["Tables"]["workout_sessions"]["Row"];
export type SleepLogRow = Database["public"]["Tables"]["sleep_logs"]["Row"];

export interface DashboardData {
  todayIso: string;
  targets: DailyTargetsRow | null;
  todayMeals: MealLogRow[];
  todayWater: WaterLogRow[];
  todayWorkout: WorkoutSessionRow | null;
  weekWorkouts: WorkoutSessionRow[];
  weekMealDates: string[];
  weekWaterDates: string[];
  recentWeights: WeightLogRow[];
  todaySleep: SleepLogRow | null;
  recentSleep: SleepLogRow[];
}

function getLocalIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDaysAgoIso(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return getLocalIsoDate(date);
}

async function requireAuth() {
  return requireSessionClient("Sign in required to load dashboard records.");
}

export const dashboardService = {
  getTodayIso(): string {
    return getLocalIsoDate();
  },

  async loadDashboard(): Promise<DashboardData> {
    const { client, user } = await requireAuth();
    const todayIso = getLocalIsoDate();
    const weekStartIso = getDaysAgoIso(6);

    const [
      targetsRes,
      mealsTodayRes,
      waterTodayRes,
      workoutTodayRes,
      weekWorkoutsRes,
      weekMealsRes,
      weekWaterRes,
      weightsRes,
      sleepRes,
    ] = await Promise.all([
      client.from("daily_targets").select("*").eq("user_id", user.id).maybeSingle(),
      client
        .from("meal_logs")
        .select("*")
        .eq("user_id", user.id)
        .eq("logged_date", todayIso)
        .order("created_at", { ascending: true }),
      client
        .from("water_logs")
        .select("*")
        .eq("user_id", user.id)
        .eq("logged_date", todayIso)
        .order("created_at", { ascending: true }),
      client
        .from("workout_sessions")
        .select("*")
        .eq("user_id", user.id)
        .eq("session_date", todayIso)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from("workout_sessions")
        .select("*")
        .eq("user_id", user.id)
        .gte("session_date", weekStartIso)
        .lte("session_date", todayIso)
        .order("session_date", { ascending: false }),
      client
        .from("meal_logs")
        .select("logged_date")
        .eq("user_id", user.id)
        .gte("logged_date", weekStartIso)
        .lte("logged_date", todayIso),
      client
        .from("water_logs")
        .select("logged_date")
        .eq("user_id", user.id)
        .gte("logged_date", weekStartIso)
        .lte("logged_date", todayIso),
      client
        .from("weight_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("logged_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(7),
      client
        .from("sleep_logs")
        .select("*")
        .eq("user_id", user.id)
        .gte("logged_date", weekStartIso)
        .lte("logged_date", todayIso)
        .order("logged_date", { ascending: false }),
    ]);

    if (
      targetsRes.error ||
      mealsTodayRes.error ||
      waterTodayRes.error ||
      workoutTodayRes.error ||
      weekWorkoutsRes.error ||
      weekMealsRes.error ||
      weekWaterRes.error ||
      weightsRes.error
    ) {
      throw new Error(
        "Unable to load dashboard records. Ensure Module 5 SQL migration (0003_dashboard_tracking.sql) has been applied.",
      );
    }

    const recentSleep = sleepRes.error ? [] : sleepRes.data ?? [];
    const todaySleep = recentSleep.find((row) => row.logged_date === todayIso) ?? null;

    return {
      todayIso,
      targets: targetsRes.data,
      todayMeals: mealsTodayRes.data ?? [],
      todayWater: waterTodayRes.data ?? [],
      todayWorkout: workoutTodayRes.data,
      weekWorkouts: weekWorkoutsRes.data ?? [],
      weekMealDates: Array.from(
        new Set((weekMealsRes.data ?? []).map((row) => row.logged_date)),
      ),
      weekWaterDates: Array.from(
        new Set((weekWaterRes.data ?? []).map((row) => row.logged_date)),
      ),
      recentWeights: weightsRes.data ?? [],
      todaySleep,
      recentSleep,
    };
  },

  async logMeal(input: {
    mealSlot: "breakfast" | "lunch" | "dinner" | "snack";
    title: string;
    calories: number;
    proteinG: number;
    carbsG?: number;
    fatG?: number;
  }): Promise<MealLogRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("meal_logs")
      .insert({
        user_id: user.id,
        logged_date: getLocalIsoDate(),
        meal_slot: input.mealSlot,
        title: input.title.trim(),
        calories: Math.round(input.calories),
        protein_g: Math.round(input.proteinG * 10) / 10,
        carbs_g: Math.round((input.carbsG ?? 0) * 10) / 10,
        fat_g: Math.round((input.fatG ?? 0) * 10) / 10,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not log meal. Check your values and try again.");
    }
    return data;
  },

  async logWater(amountMl: number): Promise<WaterLogRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("water_logs")
      .insert({
        user_id: user.id,
        logged_date: getLocalIsoDate(),
        amount_ml: Math.round(amountMl),
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not record water intake.");
    }
    return data;
  },

  async logWeight(input: { weightKg: number; notes?: string }): Promise<WeightLogRow> {
    const { client, user } = await requireAuth();
    const roundedKg = Math.round(input.weightKg * 10) / 10;

    const { data, error } = await client
      .from("weight_logs")
      .insert({
        user_id: user.id,
        logged_date: getLocalIsoDate(),
        weight_kg: roundedKg,
        notes: input.notes?.trim() || null,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not record weight entry.");
    }

    // Keep latest profile baseline weight synced
    await client
      .from("profiles")
      .update({ weight_kg: roundedKg })
      .eq("id", user.id);

    return data;
  },

  async toggleWorkoutComplete(
    sessionId: string,
    completed: boolean,
  ): Promise<WorkoutSessionRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("workout_sessions")
      .update({
        status: completed ? "completed" : "scheduled",
        completed_at: completed ? new Date().toISOString() : null,
      })
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not update workout completion status.");
    }
    return data;
  },
};
