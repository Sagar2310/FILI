import {
  getSupabaseClient,
  requireSessionClient,
} from "@/lib/supabase/client";
import {
  CoachChatResponseSchema,
  type CoachChatRequest,
  type CoachChatResponse,
  type CoachContext,
} from "@/lib/coach/schema";
import {
  getLocalIsoDate,
  shiftIsoDate,
} from "@/services/tracker.service";
import { getTodayDayLabel } from "@/services/workout.service";
import type { Database } from "@/types/database";

export type CoachConversationRow =
  Database["public"]["Tables"]["coach_conversations"]["Row"];
export type CoachMessageRow =
  Database["public"]["Tables"]["coach_messages"]["Row"];

async function requireAuth() {
  return requireSessionClient("Sign in required to access AI Coach conversations.");
}

function computeDelta(
  weights: Array<{ logged_date: string; weight_kg: number }>,
  daysBack: number,
  todayIso: string,
): number | null {
  if (weights.length < 2) return null;
  const sorted = [...weights].sort((a, b) =>
    a.logged_date.localeCompare(b.logged_date),
  );
  const latest = sorted[sorted.length - 1];
  const cutoff = shiftIsoDate(todayIso, -daysBack);
  const baseline =
    sorted.find((w) => w.logged_date >= cutoff && w !== latest) ?? sorted[0];
  if (baseline === latest) return null;
  return Math.round((latest.weight_kg - baseline.weight_kg) * 10) / 10;
}

export interface ContextSummaryItem {
  label: string;
  available: boolean;
  detail: string;
}

export interface CoachContextBundle {
  context: CoachContext;
  summaryItems: ContextSummaryItem[];
}

const CONTEXT_CACHE_TTL_MS = 2 * 60 * 1000;
let cachedBundle: {
  userId: string;
  todayIso: string;
  loadedAt: number;
  bundle: CoachContextBundle;
} | null = null;

export function invalidateCoachContextCache(): void {
  cachedBundle = null;
}

function parseSseBlock(block: string): unknown | null {
  const lines = block.split("\n");
  const dataLines: string[] = [];
  for (const line of lines) {
    if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }
  if (dataLines.length === 0) return null;
  try {
    return JSON.parse(dataLines.join("\n"));
  } catch {
    return null;
  }
}

export const coachService = {
  async buildUserContext(options?: {
    forceRefresh?: boolean;
  }): Promise<CoachContextBundle> {
    const { client, user } = await requireAuth();
    const todayIso = getLocalIsoDate();

    if (
      !options?.forceRefresh &&
      cachedBundle &&
      cachedBundle.userId === user.id &&
      cachedBundle.todayIso === todayIso &&
      Date.now() - cachedBundle.loadedAt < CONTEXT_CACHE_TTL_MS
    ) {
      return cachedBundle.bundle;
    }

    const todayDayLabel = getTodayDayLabel();
    const weekStartIso = shiftIsoDate(todayIso, -6);
    const monthStartIso = shiftIsoDate(todayIso, -29);

    // Single parallel batch with explicit minimal columns and zero duplicate table reads
    const [
      profileRes,
      lifestyleRes,
      nutritionPrefsRes,
      safetyRes,
      targetsRes,
      workoutPlanRes,
      mealPlanRes,
      todayMealsRes,
      todayWaterRes,
      workouts30dRes,
      sleep7dRes,
      weightsRes,
    ] = await Promise.allSettled([
      client
        .from("profiles")
        .select(
          "full_name, age_years, gender, height_cm, weight_kg, target_weight_kg, goal_focus, fitness_goals, experience_level",
        )
        .eq("id", user.id)
        .maybeSingle(),
      client
        .from("user_lifestyle")
        .select(
          "daily_activity_level, preferred_workout_time, available_workout_duration_min, available_workout_days, workout_environment",
        )
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("user_nutrition_preferences")
        .select(
          "diet_type, food_allergies, dietary_restrictions, food_preferences",
        )
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("user_safety_profiles")
        .select("injuries, exercise_limitations, health_restrictions")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("daily_targets")
        .select(
          "calorie_target, protein_target_g, carbs_target_g, fat_target_g, water_target_ml, weekly_workout_target",
        )
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("workout_plans")
        .select("id, name, goal_focus, days_per_week")
        .eq("user_id", user.id)
        .eq("status", "active")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from("meal_plans")
        .select("id, name, scope, diet_type, calorie_target, protein_target_g")
        .eq("user_id", user.id)
        .eq("status", "active")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from("meal_logs")
        .select("calories, protein_g")
        .eq("user_id", user.id)
        .eq("logged_date", todayIso),
      client
        .from("water_logs")
        .select("amount_ml")
        .eq("user_id", user.id)
        .eq("logged_date", todayIso),
      client
        .from("workout_sessions")
        .select("session_date, duration_min, status")
        .eq("user_id", user.id)
        .gte("session_date", monthStartIso)
        .lte("session_date", todayIso),
      client
        .from("sleep_logs")
        .select("duration_hours")
        .eq("user_id", user.id)
        .gte("logged_date", weekStartIso)
        .lte("logged_date", todayIso),
      client
        .from("weight_logs")
        .select("logged_date, weight_kg")
        .eq("user_id", user.id)
        .order("logged_date", { ascending: false })
        .limit(10),
    ]);

    const profile =
      profileRes.status === "fulfilled" ? profileRes.value.data : null;
    const lifestyle =
      lifestyleRes.status === "fulfilled" ? lifestyleRes.value.data : null;
    const nutritionPrefs =
      nutritionPrefsRes.status === "fulfilled"
        ? nutritionPrefsRes.value.data
        : null;
    const safetyProfile =
      safetyRes.status === "fulfilled" ? safetyRes.value.data : null;
    const targets =
      targetsRes.status === "fulfilled" ? targetsRes.value.data : null;
    const workoutPlan =
      workoutPlanRes.status === "fulfilled" ? workoutPlanRes.value.data : null;
    const mealPlan =
      mealPlanRes.status === "fulfilled" ? mealPlanRes.value.data : null;
    const todayMeals =
      todayMealsRes.status === "fulfilled"
        ? (todayMealsRes.value.data ?? [])
        : [];
    const todayWater =
      todayWaterRes.status === "fulfilled"
        ? (todayWaterRes.value.data ?? [])
        : [];
    const workouts30d =
      workouts30dRes.status === "fulfilled"
        ? (workouts30dRes.value.data ?? [])
        : [];
    const sleep7d =
      sleep7dRes.status === "fulfilled" ? (sleep7dRes.value.data ?? []) : [];
    const allWeights =
      weightsRes.status === "fulfilled" ? (weightsRes.value.data ?? []) : [];

    // Fetch ONLY today's plan day + compact meal/exercise rows when an active plan exists
    const [todayWorkoutDayRes, mealPlanDayRes] = await Promise.allSettled([
      workoutPlan
        ? client
            .from("workout_plan_days")
            .select("id, title, is_recovery_day")
            .eq("user_id", user.id)
            .eq("plan_id", workoutPlan.id)
            .eq("day_label", todayDayLabel)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      mealPlan
        ? client
            .from("meal_plan_days")
            .select("id")
            .eq("user_id", user.id)
            .eq("plan_id", mealPlan.id)
            .order("day_order", { ascending: true })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const todayWorkoutDay =
      todayWorkoutDayRes.status === "fulfilled"
        ? todayWorkoutDayRes.value.data
        : null;
    const firstMealDay =
      mealPlanDayRes.status === "fulfilled" ? mealPlanDayRes.value.data : null;

    const [todayExercisesRes, mealItemsRes] = await Promise.allSettled([
      todayWorkoutDay && !todayWorkoutDay.is_recovery_day
        ? client
            .from("workout_plan_exercises")
            .select("exercise_name, sets, reps, target_muscle")
            .eq("user_id", user.id)
            .eq("plan_day_id", todayWorkoutDay.id)
            .order("exercise_order", { ascending: true })
            .limit(6)
        : Promise.resolve({ data: [] }),
      firstMealDay
        ? client
            .from("meal_plan_items")
            .select("meal_slot, name, calories, protein_g")
            .eq("user_id", user.id)
            .eq("plan_day_id", firstMealDay.id)
            .order("item_order", { ascending: true })
            .limit(8)
        : Promise.resolve({ data: [] }),
    ]);

    const todayExercises =
      todayExercisesRes.status === "fulfilled"
        ? (todayExercisesRes.value.data ?? [])
        : [];
    const mealItems =
      mealItemsRes.status === "fulfilled" ? (mealItemsRes.value.data ?? []) : [];

    const todayWorkout =
      workouts30d.find((w) => w.session_date === todayIso) ?? null;
    const caloriesConsumedToday = todayMeals.reduce(
      (sum, m) => sum + Number(m.calories || 0),
      0,
    );
    const proteinConsumedTodayG =
      Math.round(
        todayMeals.reduce((sum, m) => sum + Number(m.protein_g || 0), 0) * 10,
      ) / 10;
    const waterConsumedTodayMl = todayWater.reduce(
      (sum, w) => sum + Number(w.amount_ml || 0),
      0,
    );

    const weekCompletedWorkouts = workouts30d.filter(
      (w) => w.status === "completed" && w.session_date >= weekStartIso,
    );
    const monthCompletedWorkouts = workouts30d.filter(
      (w) => w.status === "completed",
    );
    const totalTrainingMinLast7Days = weekCompletedWorkouts.reduce(
      (sum, w) => sum + Number(w.duration_min || 0),
      0,
    );

    const avgSleepHoursLast7Days =
      sleep7d.length > 0
        ? Math.round(
            (sleep7d.reduce(
              (sum, row) => sum + Number(row.duration_hours || 0),
              0,
            ) /
              sleep7d.length) *
              10,
          ) / 10
        : null;

    const latestWeightKg =
      allWeights[0]?.weight_kg ?? profile?.weight_kg ?? null;
    const firstName = profile?.full_name?.trim().split(/\s+/)[0] || null;

    const context: CoachContext = {
      todayDate: todayIso,
      profile: profile
        ? {
            firstName,
            ageYears: profile.age_years,
            gender: profile.gender,
            heightCm: profile.height_cm,
            weightKg: profile.weight_kg,
            targetWeightKg: profile.target_weight_kg,
            goalFocus: profile.goal_focus,
            fitnessGoals: profile.fitness_goals ?? [],
            experienceLevel: profile.experience_level,
          }
        : null,
      lifestyle: lifestyle
        ? {
            dailyActivityLevel: lifestyle.daily_activity_level,
            preferredWorkoutTime: lifestyle.preferred_workout_time,
            availableDurationMin: lifestyle.available_workout_duration_min,
            availableDays: lifestyle.available_workout_days ?? [],
            workoutEnvironment: lifestyle.workout_environment,
          }
        : null,
      nutritionPreferences: nutritionPrefs
        ? {
            dietType: nutritionPrefs.diet_type,
            foodAllergies: nutritionPrefs.food_allergies ?? [],
            dietaryRestrictions: nutritionPrefs.dietary_restrictions ?? [],
            foodPreferences: nutritionPrefs.food_preferences,
          }
        : null,
      safetyProfile: safetyProfile
        ? {
            injuries: safetyProfile.injuries,
            exerciseLimitations: safetyProfile.exercise_limitations,
            healthRestrictions: safetyProfile.health_restrictions,
          }
        : null,
      targets: targets
        ? {
            calorieTarget: targets.calorie_target,
            proteinTargetG: targets.protein_target_g,
            carbsTargetG: targets.carbs_target_g,
            fatTargetG: targets.fat_target_g,
            waterTargetMl: targets.water_target_ml,
            weeklyWorkoutTarget: targets.weekly_workout_target,
          }
        : null,
      activeWorkoutPlan: workoutPlan
        ? {
            name: workoutPlan.name,
            goalFocus: workoutPlan.goal_focus,
            daysPerWeek: workoutPlan.days_per_week,
            todayTitle: todayWorkoutDay?.title ?? null,
            todayIsRecovery: todayWorkoutDay?.is_recovery_day ?? false,
            todayExercises: todayExercises.map((ex) => ({
              name: ex.exercise_name,
              sets: ex.sets,
              reps: ex.reps,
              targetMuscle: ex.target_muscle,
            })),
          }
        : null,
      activeMealPlan: mealPlan
        ? {
            name: mealPlan.name,
            scope: mealPlan.scope,
            dietType: mealPlan.diet_type,
            calorieTarget: mealPlan.calorie_target,
            proteinTargetG: mealPlan.protein_target_g,
            todayMealsSummary: mealItems.map(
              (item) =>
                `${item.meal_slot}: ${item.name} (${item.calories} kcal, ${item.protein_g}g P)`,
            ),
          }
        : null,
      dailyTracking: {
        caloriesConsumedToday,
        proteinConsumedTodayG,
        waterConsumedTodayMl,
        todayMealEntriesCount: todayMeals.length,
        todayWorkoutStatus: todayWorkout?.status ?? null,
        workoutsCompletedLast7Days: weekCompletedWorkouts.length,
        workoutsCompletedLast30Days: monthCompletedWorkouts.length,
        totalTrainingMinLast7Days,
        avgSleepHoursLast7Days,
        latestWeightKg,
        weightDelta7dKg: computeDelta(allWeights, 7, todayIso),
        weightDelta30dKg: computeDelta(allWeights, 30, todayIso),
      },
    };

    const summaryItems: ContextSummaryItem[] = [
      {
        label: "Fitness profile & goal",
        available: Boolean(profile?.goal_focus || profile?.experience_level),
        detail: profile?.goal_focus
          ? profile.goal_focus.replace("-", " ")
          : "Not set yet",
      },
      {
        label: "Workout plan",
        available: Boolean(workoutPlan),
        detail: workoutPlan ? workoutPlan.name : "No active plan",
      },
      {
        label: "Nutrition plan & targets",
        available: Boolean(mealPlan || targets?.protein_target_g),
        detail: targets?.protein_target_g
          ? `${targets.protein_target_g}g protein target`
          : mealPlan
            ? mealPlan.name
            : "Not set yet",
      },
      {
        label: "Daily tracking logs",
        available:
          todayMeals.length > 0 ||
          waterConsumedTodayMl > 0 ||
          weekCompletedWorkouts.length > 0,
        detail: `${todayMeals.length} meals · ${weekCompletedWorkouts.length} workouts (7d)`,
      },
      {
        label: "Food preferences & allergies",
        available: Boolean(nutritionPrefs?.diet_type),
        detail: nutritionPrefs?.diet_type ?? "Not set yet",
      },
      {
        label: "Safety & limitations",
        available: Boolean(
          safetyProfile?.injuries ||
            safetyProfile?.exercise_limitations ||
            safetyProfile?.health_restrictions,
        ),
        detail:
          safetyProfile?.injuries || safetyProfile?.exercise_limitations
            ? "Limitations shared"
            : "None reported",
      },
    ];

    const bundle: CoachContextBundle = { context, summaryItems };
    cachedBundle = {
      userId: user.id,
      todayIso,
      loadedAt: Date.now(),
      bundle,
    };

    return bundle;
  },

  async sendMessageStream(
    request: CoachChatRequest,
    handlers: {
      onDelta: (chunk: string) => void;
    },
  ): Promise<CoachChatResponse> {
    const client = getSupabaseClient();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "text/event-stream, application/json",
    };

    if (client) {
      const {
        data: { session },
      } = await client.auth.getSession();
      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }
    }

    const res = await fetch("/api/coach/chat", {
      method: "POST",
      headers,
      body: JSON.stringify({ ...request, stream: true }),
    });

    const contentType = res.headers.get("content-type")?.toLowerCase() ?? "";

    if (!res.ok) {
      const payload = (await res.json().catch(() => null)) as
        | { error?: string }
        | null;
      throw new Error(
        payload?.error ||
          "Unable to get a response from AI Fitness Coach right now.",
      );
    }

    // Fallback when server responds with regular JSON instead of SSE
    if (!contentType.includes("text/event-stream") || !res.body) {
      const payload = (await res.json().catch(() => null)) as
        | { response?: unknown; error?: string }
        | null;
      const parsed = CoachChatResponseSchema.safeParse(payload?.response);
      if (!parsed.success) {
        throw new Error(
          "The coach returned an unexpected response format. Please try again.",
        );
      }
      handlers.onDelta(parsed.data.reply);
      return parsed.data;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalResponse: CoachChatResponse | null = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

      let sepIndex = buffer.indexOf("\n\n");
      while (sepIndex !== -1) {
        const block = buffer.slice(0, sepIndex).trim();
        buffer = buffer.slice(sepIndex + 2);
        sepIndex = buffer.indexOf("\n\n");

        if (!block) continue;
        const event = parseSseBlock(block) as
          | { type?: string; text?: string; response?: unknown; error?: string }
          | null;
        if (!event) continue;

        if (event.type === "delta" && typeof event.text === "string" && event.text) {
          handlers.onDelta(event.text);
        } else if (event.type === "error") {
          throw new Error(
            event.error || "Unable to finish the reply right now. Please try again.",
          );
        } else if (event.type === "done") {
          const parsed = CoachChatResponseSchema.safeParse(event.response);
          if (parsed.success) {
            finalResponse = parsed.data;
          }
        }
      }
    }

    if (buffer.trim()) {
      const event = parseSseBlock(buffer.trim()) as
        | { type?: string; text?: string; response?: unknown; error?: string }
        | null;
      if (event?.type === "error") {
        throw new Error(
          event.error || "Unable to finish the reply right now. Please try again.",
        );
      }
      if (event?.type === "done") {
        const parsed = CoachChatResponseSchema.safeParse(event.response);
        if (parsed.success) {
          finalResponse = parsed.data;
        }
      }
    }

    if (!finalResponse) {
      throw new Error("The coach stream ended unexpectedly. Please try again.");
    }

    return finalResponse;
  },

  async sendMessage(request: CoachChatRequest): Promise<CoachChatResponse> {
    const client = getSupabaseClient();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (client) {
      const {
        data: { session },
      } = await client.auth.getSession();
      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }
    }

    const res = await fetch("/api/coach/chat", {
      method: "POST",
      headers,
      body: JSON.stringify({ ...request, stream: false }),
    });

    const payload = (await res.json().catch(() => null)) as
      | { response?: unknown; error?: string }
      | null;

    if (!res.ok) {
      throw new Error(
        payload?.error ||
          "Unable to get a response from AI Fitness Coach right now.",
      );
    }

    const parsed = CoachChatResponseSchema.safeParse(payload?.response);
    if (!parsed.success) {
      throw new Error(
        "The coach returned an unexpected response format. Please try again.",
      );
    }

    return parsed.data;
  },

  async listConversations(): Promise<CoachConversationRow[]> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("coach_conversations")
      .select("id, user_id, title, created_at, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(30);

    if (error) {
      throw new Error(
        "Unable to load conversation history. Ensure migration 0007_ai_coach.sql has been applied.",
      );
    }
    return data ?? [];
  },

  async loadMessages(conversationId: string): Promise<CoachMessageRow[]> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("coach_messages")
      .select(
        "id, conversation_id, user_id, role, content, category, safety_flag, professional_referral, actionable_tips, used_context, created_at",
      )
      .eq("user_id", user.id)
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    if (error) {
      throw new Error("Unable to load messages for this conversation.");
    }
    return data ?? [];
  },

  async createConversation(title: string): Promise<CoachConversationRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("coach_conversations")
      .insert({
        user_id: user.id,
        title: title.trim().slice(0, 120) || "New coaching chat",
      })
      .select("id, user_id, title, created_at, updated_at")
      .single();

    if (error || !data) {
      throw new Error("Could not create conversation.");
    }
    return data;
  },

  async appendMessage(input: {
    conversation_id: string;
    role: "user" | "assistant";
    content: string;
    category?: CoachMessageRow["category"];
    safety_flag?: boolean;
    professional_referral?: string | null;
    actionable_tips?: string[];
    used_context?: string[];
  }): Promise<CoachMessageRow> {
    const { client, user } = await requireAuth();
    const { data, error } = await client
      .from("coach_messages")
      .insert({
        conversation_id: input.conversation_id,
        user_id: user.id,
        role: input.role,
        content: input.content.trim().slice(0, 4000),
        category: input.category ?? null,
        safety_flag: input.safety_flag ?? false,
        professional_referral: input.professional_referral ?? null,
        actionable_tips: input.actionable_tips ?? [],
        used_context: input.used_context ?? [],
      })
      .select(
        "id, conversation_id, user_id, role, content, category, safety_flag, professional_referral, actionable_tips, used_context, created_at",
      )
      .single();

    if (error || !data) {
      throw new Error("Could not save message to conversation history.");
    }

    // Touch conversation updated_at so latest thread stays on top
    await client
      .from("coach_conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", input.conversation_id)
      .eq("user_id", user.id);

    return data;
  },

  async deleteConversation(conversationId: string): Promise<void> {
    const { client, user } = await requireAuth();
    const { error } = await client
      .from("coach_conversations")
      .delete()
      .eq("id", conversationId)
      .eq("user_id", user.id);

    if (error) {
      throw new Error("Could not delete conversation.");
    }
  },
};
