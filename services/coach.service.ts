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
import { accountService } from "@/services/account.service";
import { nutritionService } from "@/services/nutrition.service";
import {
  getLocalIsoDate,
  shiftIsoDate,
  trackerService,
} from "@/services/tracker.service";
import {
  getTodayDayLabel,
  workoutService,
} from "@/services/workout.service";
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

export const coachService = {
  async buildUserContext(): Promise<{
    context: CoachContext;
    summaryItems: ContextSummaryItem[];
  }> {
    const todayIso = getLocalIsoDate();
    const todayDayLabel = getTodayDayLabel();

    const [
      accountRes,
      workoutPlanRes,
      mealPlanRes,
      trackerRes,
    ] = await Promise.allSettled([
      accountService.getSnapshot(),
      workoutService.loadActivePlan(),
      nutritionService.loadActivePlan(),
      trackerService.loadSnapshot("monthly", todayIso),
    ]);

    const account = accountRes.status === "fulfilled" ? accountRes.value : null;
    const workoutPlan =
      workoutPlanRes.status === "fulfilled" ? workoutPlanRes.value : null;
    const mealPlan =
      mealPlanRes.status === "fulfilled" ? mealPlanRes.value : null;
    const tracker = trackerRes.status === "fulfilled" ? trackerRes.value : null;

    const profile = account?.profile ?? null;
    const lifestyle = account?.lifestyle ?? null;
    const nutritionPrefs = account?.nutritionPreferences ?? null;
    const safetyProfile = account?.safetyProfile ?? null;
    const targets = tracker?.targets ?? null;

    const todayWorkoutDay = workoutPlan?.days.find(
      (d) => d.day_label === todayDayLabel,
    );
    const todayMeals = (tracker?.meals ?? []).filter(
      (m) => m.logged_date === todayIso,
    );
    const todayWater = (tracker?.waterLogs ?? []).filter(
      (w) => w.logged_date === todayIso,
    );
    const todayWorkout =
      (tracker?.workouts ?? []).find((w) => w.session_date === todayIso) ?? null;

    const caloriesConsumedToday = todayMeals.reduce(
      (sum, m) => sum + m.calories,
      0,
    );
    const proteinConsumedTodayG =
      Math.round(
        todayMeals.reduce((sum, m) => sum + Number(m.protein_g || 0), 0) * 10,
      ) / 10;
    const waterConsumedTodayMl = todayWater.reduce(
      (sum, w) => sum + w.amount_ml,
      0,
    );

    const weekStartIso = shiftIsoDate(todayIso, -6);
    const weekCompletedWorkouts = (tracker?.workouts ?? []).filter(
      (w) => w.status === "completed" && w.session_date >= weekStartIso,
    );
    const monthCompletedWorkouts = (tracker?.workouts ?? []).filter(
      (w) => w.status === "completed",
    );
    const totalTrainingMinLast7Days = weekCompletedWorkouts.reduce(
      (sum, w) => sum + Number(w.duration_min || 0),
      0,
    );

    const recentSleep = (tracker?.sleepLogs ?? []).filter(
      (row) => row.logged_date >= weekStartIso && row.logged_date <= todayIso,
    );
    const avgSleepHoursLast7Days =
      recentSleep.length > 0
        ? Math.round(
            (recentSleep.reduce(
              (sum, row) => sum + Number(row.duration_hours || 0),
              0,
            ) /
              recentSleep.length) *
              10,
          ) / 10
        : null;

    const allWeights = tracker?.recentAllWeights ?? [];
    const latestWeightKg = allWeights[0]?.weight_kg ?? profile?.weight_kg ?? null;

    const firstName =
      profile?.full_name?.trim().split(/\s+/)[0] || null;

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
            todayExercises: (todayWorkoutDay?.exercises ?? []).slice(0, 8).map((ex) => ({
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
            todayMealsSummary: (mealPlan.days[0]?.items ?? [])
              .slice(0, 10)
              .map((item) => `${item.meal_slot}: ${item.name} (${item.calories} kcal, ${item.protein_g}g P)`),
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

    return { context, summaryItems };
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
      body: JSON.stringify(request),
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
      .select("*")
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
      .select("*")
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
      .select("*")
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
      .select("*")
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
