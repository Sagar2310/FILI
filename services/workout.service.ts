import { getSupabaseClient, requireSessionClient } from "@/lib/supabase/client";
import type { LibraryExercise } from "@/lib/workouts/exercise-library";
import {
  GeneratedWorkoutPlanSchema,
  type GenerateWorkoutRequest,
  type GeneratedWorkoutPlan,
} from "@/lib/workouts/schema";
import type { Database } from "@/types/database";

export type WorkoutPlanRow = Database["public"]["Tables"]["workout_plans"]["Row"];
export type WorkoutPlanDayRow = Database["public"]["Tables"]["workout_plan_days"]["Row"];
export type WorkoutPlanExerciseRow =
  Database["public"]["Tables"]["workout_plan_exercises"]["Row"];
export type ExerciseCompletionRow =
  Database["public"]["Tables"]["exercise_completions"]["Row"];
export type WorkoutSessionRow =
  Database["public"]["Tables"]["workout_sessions"]["Row"];

export interface HydratedWorkoutExercise extends WorkoutPlanExerciseRow {
  completedToday: boolean;
}

export interface HydratedWorkoutDay extends WorkoutPlanDayRow {
  exercises: HydratedWorkoutExercise[];
  sessionCompletedToday: boolean;
}

export interface HydratedWorkoutPlan extends WorkoutPlanRow {
  days: HydratedWorkoutDay[];
}

export interface WorkoutHistoryEntry {
  id: string;
  sessionDate: string;
  title: string;
  focus: string | null;
  durationMin: number | null;
  status: WorkoutSessionRow["status"];
  completedAt: string | null;
  exercisesCompleted: number;
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function getLocalIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getTodayDayLabel(): "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun" {
  return WEEKDAY_SHORT[new Date().getDay()];
}

async function requireAuth() {
  return requireSessionClient("Sign in required to access workout plans.");
}

async function syncTodaySessionRecord(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  userId: string,
  day: { title: string; focus: string; estimated_duration_min: number; is_recovery_day: boolean },
  status: "scheduled" | "completed",
) {
  const todayIso = getLocalIsoDate();
  const { data: existing } = await client
    .from("workout_sessions")
    .select("id")
    .eq("user_id", userId)
    .eq("session_date", todayIso)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing) {
    await client
      .from("workout_sessions")
      .update({
        title: day.title,
        focus: day.focus,
        duration_min: day.estimated_duration_min,
        status,
        completed_at: status === "completed" ? new Date().toISOString() : null,
      })
      .eq("id", existing.id)
      .eq("user_id", userId);
    return;
  }

  await client.from("workout_sessions").insert({
    user_id: userId,
    session_date: todayIso,
    title: day.title,
    focus: day.focus,
    duration_min: day.estimated_duration_min,
    status,
    completed_at: status === "completed" ? new Date().toISOString() : null,
  });
}

export const workoutService = {
  async generatePlan(
    request: GenerateWorkoutRequest,
    options?: { signal?: AbortSignal },
  ): Promise<GeneratedWorkoutPlan> {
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
      response = await fetch("/api/workouts/generate", {
        method: "POST",
        headers,
        body: JSON.stringify(request),
        signal: controller.signal,
      });
    } catch (err) {
      if (timedOut) {
        throw new Error("Workout plan generation timed out. Please try again.");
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
          "Unable to generate workout plan right now. Please try again.",
      );
    }

    const parsed = GeneratedWorkoutPlanSchema.safeParse(payload?.plan ?? payload);
    if (!parsed.success) {
      throw new Error(
        "The generated workout plan had an unexpected format. Please try again.",
      );
    }

    return parsed.data;
  },

  async loadActivePlan(): Promise<HydratedWorkoutPlan | null> {
    const { client, user } = await requireAuth();
    const todayIso = getLocalIsoDate();

    // Run plan+days+exercises nested fetch in parallel with today's completions & session
    const [planRes, completionsRes, todaySessionRes] = await Promise.all([
      client
        .from("workout_plans")
        .select("*, days:workout_plan_days(*, exercises:workout_plan_exercises(*))")
        .eq("user_id", user.id)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from("exercise_completions")
        .select("plan_exercise_id")
        .eq("user_id", user.id)
        .eq("completed_date", todayIso),
      client
        .from("workout_sessions")
        .select("title")
        .eq("user_id", user.id)
        .eq("session_date", todayIso)
        .eq("status", "completed")
        .limit(1)
        .maybeSingle(),
    ]);

    if (planRes.error) {
      throw new Error(
        "Unable to load workout plan. Ensure migration 0004_workout_planner.sql has been applied.",
      );
    }
    if (!planRes.data) {
      return null;
    }

    const raw = planRes.data as unknown as WorkoutPlanRow & {
      days?: Array<WorkoutPlanDayRow & { exercises?: WorkoutPlanExerciseRow[] }>;
    };

    const completedSet = new Set(
      (completionsRes.error ? [] : completionsRes.data ?? []).map(
        (row) => row.plan_exercise_id,
      ),
    );
    const todayCompletedTitle = todaySessionRes.data?.title ?? null;

    const hydratedDays: HydratedWorkoutDay[] = (raw.days ?? [])
      .filter((day) => day.user_id === user.id)
      .sort((a, b) => a.day_order - b.day_order)
      .map((day) => ({
        id: day.id,
        plan_id: day.plan_id,
        user_id: day.user_id,
        day_order: day.day_order,
        day_label: day.day_label,
        title: day.title,
        focus: day.focus,
        is_recovery_day: day.is_recovery_day,
        estimated_duration_min: day.estimated_duration_min,
        warmup_guidance: day.warmup_guidance,
        cooldown_guidance: day.cooldown_guidance,
        created_at: day.created_at,
        exercises: (day.exercises ?? [])
          .filter((ex) => ex.user_id === user.id)
          .sort((a, b) => a.exercise_order - b.exercise_order)
          .map((ex) => ({
            ...ex,
            completedToday: completedSet.has(ex.id),
          })),
        sessionCompletedToday:
          todayCompletedTitle !== null && todayCompletedTitle === day.title,
      }));

    return {
      id: raw.id,
      user_id: raw.user_id,
      name: raw.name,
      goal_focus: raw.goal_focus,
      experience_level: raw.experience_level,
      days_per_week: raw.days_per_week,
      workout_environment: raw.workout_environment,
      summary: raw.summary,
      safety_note: raw.safety_note,
      status: raw.status,
      generated_by: raw.generated_by,
      created_at: raw.created_at,
      updated_at: raw.updated_at,
      days: hydratedDays,
    };
  },

  async saveGeneratedPlan(
    generated: GeneratedWorkoutPlan,
    request: GenerateWorkoutRequest,
    archiveExisting: boolean,
  ): Promise<HydratedWorkoutPlan> {
    const { client, user } = await requireAuth();

    if (archiveExisting) {
      const { error: archiveError } = await client
        .from("workout_plans")
        .update({ status: "archived" })
        .eq("user_id", user.id)
        .eq("status", "active");

      if (archiveError) {
        throw new Error("Could not archive your previous active workout plan.");
      }
    }

    const trainingDaysCount = generated.days.filter((d) => !d.isRecoveryDay).length;

    const { data: createdPlan, error: planError } = await client
      .from("workout_plans")
      .insert({
        user_id: user.id,
        name: generated.name,
        goal_focus: request.goalFocus,
        experience_level: request.experienceLevel,
        days_per_week: Math.max(1, Math.min(7, trainingDaysCount || request.availableDays.length)),
        workout_environment: request.workoutEnvironment,
        summary: generated.summary,
        safety_note: generated.safetyNote,
        status: "active",
        generated_by: "ai",
      })
      .select("*")
      .single();

    if (planError || !createdPlan) {
      throw new Error(
        "Could not save workout plan. Ensure migration 0004_workout_planner.sql has been applied.",
      );
    }

    const dayInserts: Database["public"]["Tables"]["workout_plan_days"]["Insert"][] =
      generated.days.map((day) => ({
        plan_id: createdPlan.id,
        user_id: user.id,
        day_order: day.dayOrder,
        day_label: day.dayLabel,
        title: day.title,
        focus: day.focus,
        is_recovery_day: day.isRecoveryDay,
        estimated_duration_min: day.estimatedDurationMin,
        warmup_guidance: day.warmupGuidance,
        cooldown_guidance: day.cooldownGuidance,
      }));

    const { data: createdDays, error: daysError } = await client
      .from("workout_plan_days")
      .insert(dayInserts)
      .select("*");

    if (daysError || !createdDays) {
      throw new Error("Saved plan header, but failed to save workout days.");
    }

    const dayByOrder = new Map(createdDays.map((row) => [row.day_order, row]));

    const exerciseInserts: Database["public"]["Tables"]["workout_plan_exercises"]["Insert"][] =
      [];

    for (const day of generated.days) {
      const savedDay = dayByOrder.get(day.dayOrder);
      if (!savedDay) continue;

      day.exercises.forEach((exercise, idx) => {
        exerciseInserts.push({
          plan_day_id: savedDay.id,
          user_id: user.id,
          exercise_order: idx + 1,
          exercise_id: exercise.exerciseId,
          exercise_name: exercise.exerciseName,
          target_muscle: exercise.targetMuscle,
          secondary_muscles: exercise.secondaryMuscles,
          equipment: exercise.equipment,
          difficulty: exercise.difficulty,
          sets: exercise.sets,
          reps: exercise.reps,
          rest_sec: exercise.restSec,
          instructions: exercise.instructions,
          selection_reason: exercise.selectionReason,
          alternatives: exercise.alternatives,
        });
      });
    }

    let savedExercises: WorkoutPlanExerciseRow[] = [];
    if (exerciseInserts.length > 0) {
      const { data: insertedExercises, error: exError } = await client
        .from("workout_plan_exercises")
        .insert(exerciseInserts)
        .select("*");

      if (exError) {
        throw new Error("Saved workout days, but failed to save exercise selections.");
      }
      savedExercises = insertedExercises ?? [];
    }

    // Sync today's scheduled workout into workout_sessions for Module 5 Overview
    const todayLabel = getTodayDayLabel();
    const todayDay = createdDays.find((d) => d.day_label === todayLabel);
    if (todayDay && !todayDay.is_recovery_day) {
      await syncTodaySessionRecord(client, user.id, todayDay, "scheduled");
    }

    // Hydrate directly from insert responses (avoids redundant reload roundtrips)
    const hydratedDays: HydratedWorkoutDay[] = [...createdDays]
      .sort((a, b) => a.day_order - b.day_order)
      .map((day) => ({
        ...day,
        exercises: savedExercises
          .filter((ex) => ex.plan_day_id === day.id)
          .sort((a, b) => a.exercise_order - b.exercise_order)
          .map((ex) => ({ ...ex, completedToday: false })),
        sessionCompletedToday: false,
      }));

    return { ...createdPlan, days: hydratedDays };
  },

  async replaceExercise(
    planExerciseId: string,
    replacement: LibraryExercise,
    selectionReason: string,
  ): Promise<WorkoutPlanExerciseRow> {
    const { client, user } = await requireAuth();
    const parsedSets = Number.parseInt(replacement.setsGuidance, 10);

    const { data, error } = await client
      .from("workout_plan_exercises")
      .update({
        exercise_id: replacement.id,
        exercise_name: replacement.name,
        target_muscle: replacement.targetMuscle,
        secondary_muscles: replacement.secondaryMuscles,
        equipment: replacement.equipment,
        difficulty: replacement.difficulty,
        sets: Number.isFinite(parsedSets) && parsedSets >= 1 ? Math.min(parsedSets, 6) : 3,
        reps: replacement.repsGuidance,
        rest_sec: replacement.restSec,
        instructions: replacement.instructions,
        selection_reason: selectionReason,
        alternatives: replacement.alternatives,
      })
      .eq("id", planExerciseId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error("Could not replace exercise in your saved plan.");
    }
    return data;
  },

  async toggleExerciseCompletion(
    planDayId: string,
    planExerciseId: string,
    completed: boolean,
  ): Promise<void> {
    const { client, user } = await requireAuth();
    const todayIso = getLocalIsoDate();

    if (completed) {
      const { error } = await client.from("exercise_completions").upsert(
        {
          user_id: user.id,
          plan_day_id: planDayId,
          plan_exercise_id: planExerciseId,
          completed_date: todayIso,
        },
        { onConflict: "user_id,plan_exercise_id,completed_date" },
      );
      if (error) {
        throw new Error("Could not save exercise completion.");
      }
      return;
    }

    const { error } = await client
      .from("exercise_completions")
      .delete()
      .eq("user_id", user.id)
      .eq("plan_exercise_id", planExerciseId)
      .eq("completed_date", todayIso);

    if (error) {
      throw new Error("Could not remove exercise completion.");
    }
  },

  async markDayComplete(day: HydratedWorkoutDay): Promise<void> {
    const { client, user } = await requireAuth();
    await syncTodaySessionRecord(client, user.id, day, "completed");
  },

  async loadWorkoutHistory(): Promise<WorkoutHistoryEntry[]> {
    const { client, user } = await requireAuth();

    const [sessionsRes, completionsRes] = await Promise.all([
      client
        .from("workout_sessions")
        .select("*")
        .eq("user_id", user.id)
        .order("session_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(20),
      client
        .from("exercise_completions")
        .select("completed_date")
        .eq("user_id", user.id)
        .order("completed_date", { ascending: false })
        .limit(200),
    ]);

    if (sessionsRes.error) {
      throw new Error("Unable to load workout history.");
    }

    const countByDate = new Map<string, number>();
    for (const row of completionsRes.data ?? []) {
      countByDate.set(
        row.completed_date,
        (countByDate.get(row.completed_date) ?? 0) + 1,
      );
    }

    return (sessionsRes.data ?? []).map((row) => ({
      id: row.id,
      sessionDate: row.session_date,
      title: row.title,
      focus: row.focus,
      durationMin: row.duration_min,
      status: row.status,
      completedAt: row.completed_at,
      exercisesCompleted: countByDate.get(row.session_date) ?? 0,
    }));
  },
};
