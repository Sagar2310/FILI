import { requireSessionClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

export type TrackerRange = "daily" | "weekly" | "monthly";

export type MealLogRow = Database["public"]["Tables"]["meal_logs"]["Row"];
export type WaterLogRow = Database["public"]["Tables"]["water_logs"]["Row"];
export type WeightLogRow = Database["public"]["Tables"]["weight_logs"]["Row"];
export type WorkoutSessionRow = Database["public"]["Tables"]["workout_sessions"]["Row"];
export type SleepLogRow = Database["public"]["Tables"]["sleep_logs"]["Row"];
export type DailyTargetsRow = Database["public"]["Tables"]["daily_targets"]["Row"];

export interface ExerciseHistoryItem {
  id: string;
  completedDate: string;
  completedAt: string;
  exerciseName: string;
  targetMuscle: string;
}

export interface TrackerSnapshot {
  range: TrackerRange;
  anchorDate: string;
  startDate: string;
  endDate: string;
  targets: DailyTargetsRow | null;
  meals: MealLogRow[];
  waterLogs: WaterLogRow[];
  weightLogs: WeightLogRow[];
  recentAllWeights: WeightLogRow[];
  workouts: WorkoutSessionRow[];
  exerciseHistory: ExerciseHistoryItem[];
  sleepLogs: SleepLogRow[];
  sleepTableAvailable: boolean;
}

export function getLocalIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  date.setDate(date.getDate() + deltaDays);
  return getLocalIsoDate(date);
}

export function getRangeBounds(range: TrackerRange, anchorDate: string) {
  if (range === "daily") {
    return { startDate: anchorDate, endDate: anchorDate };
  }
  if (range === "weekly") {
    return { startDate: shiftIsoDate(anchorDate, -6), endDate: anchorDate };
  }
  return { startDate: shiftIsoDate(anchorDate, -29), endDate: anchorDate };
}

async function requireAuth() {
  return requireSessionClient("Sign in required to access daily tracker records.");
}

export const trackerService = {
  async loadSnapshot(
    range: TrackerRange,
    anchorDate: string,
  ): Promise<TrackerSnapshot> {
    const { client, user } = await requireAuth();
    const { startDate, endDate } = getRangeBounds(range, anchorDate);
    const weightHistoryStart = shiftIsoDate(anchorDate, -60);

    const [
      targetsRes,
      mealsRes,
      waterRes,
      weightsRes,
      allWeightsRes,
      workoutsRes,
      completionsRes,
      sleepRes,
    ] = await Promise.all([
      client.from("daily_targets").select("*").eq("user_id", user.id).maybeSingle(),
      client
        .from("meal_logs")
        .select("*")
        .eq("user_id", user.id)
        .gte("logged_date", startDate)
        .lte("logged_date", endDate)
        .order("logged_date", { ascending: false })
        .order("created_at", { ascending: false }),
      client
        .from("water_logs")
        .select("*")
        .eq("user_id", user.id)
        .gte("logged_date", startDate)
        .lte("logged_date", endDate)
        .order("logged_date", { ascending: false })
        .order("created_at", { ascending: false }),
      client
        .from("weight_logs")
        .select("*")
        .eq("user_id", user.id)
        .gte("logged_date", startDate)
        .lte("logged_date", endDate)
        .order("logged_date", { ascending: false })
        .order("created_at", { ascending: false }),
      client
        .from("weight_logs")
        .select("*")
        .eq("user_id", user.id)
        .gte("logged_date", weightHistoryStart)
        .lte("logged_date", endDate)
        .order("logged_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(90),
      client
        .from("workout_sessions")
        .select("*")
        .eq("user_id", user.id)
        .gte("session_date", startDate)
        .lte("session_date", endDate)
        .order("session_date", { ascending: false })
        .order("created_at", { ascending: false }),
      client
        .from("exercise_completions")
        .select("id, completed_date, completed_at, plan_exercise_id")
        .eq("user_id", user.id)
        .gte("completed_date", startDate)
        .lte("completed_date", endDate)
        .order("completed_at", { ascending: false })
        .limit(100),
      client
        .from("sleep_logs")
        .select("*")
        .eq("user_id", user.id)
        .gte("logged_date", startDate)
        .lte("logged_date", endDate)
        .order("logged_date", { ascending: false }),
    ]);

    if (
      targetsRes.error ||
      mealsRes.error ||
      waterRes.error ||
      weightsRes.error ||
      workoutsRes.error
    ) {
      throw new Error(
        "Unable to load tracking records. Ensure migrations 0003–0006 have been applied.",
      );
    }

    // Resolve exercise names safely if exercise_completions returned rows
    let exerciseHistory: ExerciseHistoryItem[] = [];
    const compRows = completionsRes.error ? [] : completionsRes.data ?? [];
    if (compRows.length > 0) {
      const exerciseIds = Array.from(
        new Set(compRows.map((row) => row.plan_exercise_id)),
      );
      const { data: exMeta } = await client
        .from("workout_plan_exercises")
        .select("id, exercise_name, target_muscle")
        .eq("user_id", user.id)
        .in("id", exerciseIds);

      const metaMap = new Map((exMeta ?? []).map((m) => [m.id, m]));
      exerciseHistory = compRows.map((row) => {
        const meta = metaMap.get(row.plan_exercise_id);
        return {
          id: row.id,
          completedDate: row.completed_date,
          completedAt: row.completed_at,
          exerciseName: meta?.exercise_name ?? "Completed exercise",
          targetMuscle: meta?.target_muscle ?? "Training",
        };
      });
    }

    return {
      range,
      anchorDate,
      startDate,
      endDate,
      targets: targetsRes.data,
      meals: mealsRes.data ?? [],
      waterLogs: waterRes.data ?? [],
      weightLogs: weightsRes.data ?? [],
      recentAllWeights: allWeightsRes.error ? weightsRes.data ?? [] : allWeightsRes.data ?? [],
      workouts: workoutsRes.data ?? [],
      exerciseHistory,
      sleepLogs: sleepRes.error ? [] : sleepRes.data ?? [],
      sleepTableAvailable: !sleepRes.error,
    };
  },

  async addMeal(input: {
    logged_date: string;
    meal_slot: "breakfast" | "lunch" | "dinner" | "snack";
    title: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }): Promise<MealLogRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("meal_logs")
      .insert({
        user_id: user.id,
        logged_date: input.logged_date,
        meal_slot: input.meal_slot,
        title: input.title.trim().slice(0, 160),
        calories: Math.max(0, Math.min(6000, Math.round(input.calories))),
        protein_g: Math.max(0, Math.round(input.protein_g * 10) / 10),
        carbs_g: Math.max(0, Math.round(input.carbs_g * 10) / 10),
        fat_g: Math.max(0, Math.round(input.fat_g * 10) / 10),
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not save meal entry.");
    }
    return data;
  },

  async updateMeal(
    id: string,
    input: {
      logged_date: string;
      meal_slot: "breakfast" | "lunch" | "dinner" | "snack";
      title: string;
      calories: number;
      protein_g: number;
      carbs_g: number;
      fat_g: number;
    },
  ): Promise<MealLogRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("meal_logs")
      .update({
        logged_date: input.logged_date,
        meal_slot: input.meal_slot,
        title: input.title.trim().slice(0, 160),
        calories: Math.max(0, Math.min(6000, Math.round(input.calories))),
        protein_g: Math.max(0, Math.round(input.protein_g * 10) / 10),
        carbs_g: Math.max(0, Math.round(input.carbs_g * 10) / 10),
        fat_g: Math.max(0, Math.round(input.fat_g * 10) / 10),
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not update meal entry.");
    }
    return data;
  },

  async deleteMeal(id: string): Promise<void> {
    const { client, user } = await requireAuth();
    const { error } = await client
      .from("meal_logs")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) {
      throw new Error("Could not delete meal entry.");
    }
  },

  async addWater(loggedDate: string, amountMl: number): Promise<WaterLogRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("water_logs")
      .insert({
        user_id: user.id,
        logged_date: loggedDate,
        amount_ml: Math.max(1, Math.min(4000, Math.round(amountMl))),
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not save water entry.");
    }
    return data;
  },

  async updateWater(
    id: string,
    loggedDate: string,
    amountMl: number,
  ): Promise<WaterLogRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("water_logs")
      .update({
        logged_date: loggedDate,
        amount_ml: Math.max(1, Math.min(4000, Math.round(amountMl))),
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not update water entry.");
    }
    return data;
  },

  async deleteWater(id: string): Promise<void> {
    const { client, user } = await requireAuth();
    const { error } = await client
      .from("water_logs")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) {
      throw new Error("Could not delete water entry.");
    }
  },

  async updateWaterTarget(targetMl: number): Promise<DailyTargetsRow> {
    const { client, user } = await requireAuth();
    const clamped = Math.max(500, Math.min(10000, Math.round(targetMl)));
    const { data, error } = await client
      .from("daily_targets")
      .upsert(
        {
          user_id: user.id,
          water_target_ml: clamped,
        },
        { onConflict: "user_id" },
      )
      .select("*")
      .single();
    if (error || !data) {
      throw new Error("Could not update hydration target.");
    }
    return data;
  },

  async upsertWeightForDate(input: {
    logged_date: string;
    weight_kg: number;
    notes?: string;
  }): Promise<WeightLogRow> {
    const { client, user } = await requireAuth();
    const roundedKg = Math.round(input.weight_kg * 10) / 10;

    // Prevent accidental duplicate weigh-ins on the same date by updating existing entry
    const { data: existing } = await client
      .from("weight_logs")
      .select("id")
      .eq("user_id", user.id)
      .eq("logged_date", input.logged_date)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const query = existing
      ? client
          .from("weight_logs")
          .update({
            weight_kg: roundedKg,
            notes: input.notes?.trim() || null,
          })
          .eq("id", existing.id)
          .eq("user_id", user.id)
      : client.from("weight_logs").insert({
          user_id: user.id,
          logged_date: input.logged_date,
          weight_kg: roundedKg,
          notes: input.notes?.trim() || null,
        });

    const { data, error } = await query.select("*").single();
    if (error || !data) {
      throw new Error("Could not save weight entry.");
    }

    // Keep profile weight aligned with the latest recorded date
    const { data: latest } = await client
      .from("weight_logs")
      .select("weight_kg")
      .eq("user_id", user.id)
      .order("logged_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latest) {
      await client
        .from("profiles")
        .update({ weight_kg: latest.weight_kg })
        .eq("id", user.id);
    }

    return data;
  },

  async updateWeight(
    id: string,
    input: { logged_date: string; weight_kg: number; notes?: string },
  ): Promise<WeightLogRow> {
    const { client, user } = await requireAuth();
    const roundedKg = Math.round(input.weight_kg * 10) / 10;
    const { data, error } = await client
      .from("weight_logs")
      .update({
        logged_date: input.logged_date,
        weight_kg: roundedKg,
        notes: input.notes?.trim() || null,
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not update weight entry.");
    }
    return data;
  },

  async deleteWeight(id: string): Promise<void> {
    const { client, user } = await requireAuth();
    const { error } = await client
      .from("weight_logs")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) {
      throw new Error("Could not delete weight entry.");
    }
  },

  async addWorkoutSession(input: {
    session_date: string;
    title: string;
    focus?: string;
    duration_min?: number | null;
    status: "scheduled" | "in_progress" | "completed" | "skipped";
  }): Promise<WorkoutSessionRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("workout_sessions")
      .insert({
        user_id: user.id,
        session_date: input.session_date,
        title: input.title.trim().slice(0, 160),
        focus: input.focus?.trim() || null,
        duration_min:
          input.duration_min != null
            ? Math.max(5, Math.min(300, Math.round(input.duration_min)))
            : null,
        status: input.status,
        completed_at:
          input.status === "completed" ? new Date().toISOString() : null,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not save workout session.");
    }
    return data;
  },

  async updateWorkoutSession(
    id: string,
    input: {
      session_date: string;
      title: string;
      focus?: string;
      duration_min?: number | null;
      status: "scheduled" | "in_progress" | "completed" | "skipped";
    },
  ): Promise<WorkoutSessionRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("workout_sessions")
      .update({
        session_date: input.session_date,
        title: input.title.trim().slice(0, 160),
        focus: input.focus?.trim() || null,
        duration_min:
          input.duration_min != null
            ? Math.max(5, Math.min(300, Math.round(input.duration_min)))
            : null,
        status: input.status,
        completed_at:
          input.status === "completed" ? new Date().toISOString() : null,
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not update workout session.");
    }
    return data;
  },

  async deleteWorkoutSession(id: string): Promise<void> {
    const { client, user } = await requireAuth();
    const { error } = await client
      .from("workout_sessions")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) {
      throw new Error("Could not delete workout session.");
    }
  },

  async upsertSleepForDate(input: {
    logged_date: string;
    duration_hours: number;
    quality?: number | null;
    notes?: string;
  }): Promise<SleepLogRow> {
    const { client, user } = await requireAuth();
    const clampedHours = Math.max(
      0.5,
      Math.min(18, Math.round(input.duration_hours * 100) / 100),
    );
    const { data, error } = await client
      .from("sleep_logs")
      .upsert(
        {
          user_id: user.id,
          logged_date: input.logged_date,
          duration_hours: clampedHours,
          quality: input.quality ?? null,
          notes: input.notes?.trim() || null,
        },
        { onConflict: "user_id,logged_date" },
      )
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(
        "Could not save sleep entry. Ensure migration 0006_sleep_tracker.sql has been applied.",
      );
    }
    return data;
  },

  async deleteSleep(id: string): Promise<void> {
    const { client, user } = await requireAuth();
    const { error } = await client
      .from("sleep_logs")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) {
      throw new Error("Could not delete sleep entry.");
    }
  },
};
