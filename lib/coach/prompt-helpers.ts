import type { CoachCategory, CoachContext } from "./schema.ts";
import {
  FOOD_DATABASE,
  isFoodCompatibleWithDiet,
} from "../nutrition/food-database.ts";
import type { DietType } from "../../types/database.ts";

export const COACH_SYSTEM_INSTRUCTION = [
  "You are FILI's personal AI fitness & nutrition coach (general guidance, not medical advice).",
  "Rules:",
  "- Use ONLY facts present in userContext. Never invent weights, calories, workouts, or targets; if missing, say so plainly and suggest logging it in FILI.",
  "- Respect dietType, foodAllergies, dietaryRestrictions, and injuries strictly.",
  "- For food swaps/protein questions, ground macros in referenceFoods when provided.",
  "- NEVER diagnose, prescribe, or advise pushing through sharp/acute pain. For urgent symptoms (chest pain, dizziness, severe pain, breathing trouble, disordered eating), advise stopping exercise and consulting a qualified clinician immediately.",
  "- Keep replies concise, warm, and scannable (2-4 short sentences plus up to 3 brief '-' action bullets when helpful). Do NOT output JSON or markdown headings.",
].join("\n");

const NUTRITION_TOPIC_PATTERN =
  /\b(protein|calorie|kcal|carb|fat|macro|meal|food|eat|diet|breakfast|lunch|dinner|snack|swap|substitut|replace|chicken|paneer|dal|egg|tofu|soya|roti|rice|curd|yogurt|oats|shake|whey|post[- ]?workout|pre[- ]?workout|vegetarian|vegan|eggetarian|affordable|budget|hydration|water)\b/i;

const SUBSTITUTION_PATTERN =
  /\b(swap|substitut|replace|instead of|alternative|switch)\b/i;

const WORKOUT_TOPIC_PATTERN =
  /\b(workout|exercise|train|gym|push|pull|leg|squat|bench|deadlift|cardio|run|missed|shorten|quick|split|set|rep|rest|recovery|stretch|warm[- ]?up|mobility)\b/i;

const PROGRESS_TOPIC_PATTERN =
  /\b(progress|weight|delta|trend|lose|gain|kg|lb|week|month|sleep|average|how am i doing|streak)\b/i;

export function classifyCoachTopic(
  message: string,
  safetyRedFlag: boolean,
): CoachCategory {
  if (safetyRedFlag) return "safety_referral";
  if (SUBSTITUTION_PATTERN.test(message)) return "substitution";
  if (NUTRITION_TOPIC_PATTERN.test(message)) return "nutrition";
  if (WORKOUT_TOPIC_PATTERN.test(message)) return "workout";
  if (PROGRESS_TOPIC_PATTERN.test(message)) return "progress";
  return "general";
}

function parseDietType(raw: string | null | undefined): DietType | null {
  if (
    raw === "vegetarian" ||
    raw === "non-vegetarian" ||
    raw === "vegan" ||
    raw === "eggetarian"
  ) {
    return raw;
  }
  return null;
}

/**
 * Returns a compact pipe-delimited string of verified reference foods ONLY when
 * the question relates to nutrition, protein, meals, or food swaps.
 */
export function buildCompactReferenceFoods(
  message: string,
  dietType?: string | null,
): string | null {
  if (!NUTRITION_TOPIC_PATTERN.test(message)) {
    return null;
  }
  const normalizedDiet = parseDietType(dietType);
  const pool = normalizedDiet
    ? FOOD_DATABASE.filter((food) => isFoodCompatibleWithDiet(food, normalizedDiet))
    : FOOD_DATABASE;

  // Prefer high-protein / staple entries and keep token footprint tiny
  const q = message.toLowerCase();
  const prioritized = [...pool].sort((a, b) => {
    const aHit = q.includes(a.name.toLowerCase().split(" ")[0]) ? 1 : 0;
    const bHit = q.includes(b.name.toLowerCase().split(" ")[0]) ? 1 : 0;
    if (aHit !== bHit) return bHit - aHit;
    return b.proteinG - a.proteinG;
  });

  const rows = prioritized
    .slice(0, 18)
    .map((f) => `${f.name}|${f.servingSize}|${f.calories}kcal|${f.proteinG}gP`);
  return rows.length > 0 ? rows.join("; ") : null;
}

/**
 * Compresses full CoachContext into a lean object containing only populated values
 * so Gemini prompts stay fast and low-token without losing personalization.
 */
export function compactCoachContext(
  context: CoachContext | null | undefined,
): Record<string, unknown> | null {
  if (!context) return null;

  const out: Record<string, unknown> = {};
  if (context.todayDate) out.today = context.todayDate;

  const p = context.profile;
  if (p) {
    const summary: Record<string, unknown> = {};
    if (p.firstName) summary.name = p.firstName;
    if (p.goalFocus) summary.goal = p.goalFocus;
    if (p.experienceLevel) summary.level = p.experienceLevel;
    if (p.ageYears) summary.age = p.ageYears;
    if (p.weightKg != null) summary.wtKg = p.weightKg;
    if (p.targetWeightKg != null) summary.targetWtKg = p.targetWeightKg;
    if (p.heightCm != null) summary.htCm = p.heightCm;
    if (Object.keys(summary).length > 0) out.profile = summary;
  }

  const l = context.lifestyle;
  if (l) {
    const summary: Record<string, unknown> = {};
    if (l.dailyActivityLevel) summary.activity = l.dailyActivityLevel;
    if (l.availableDurationMin) summary.sessionMin = l.availableDurationMin;
    if (l.workoutEnvironment) summary.env = l.workoutEnvironment;
    if (l.preferredWorkoutTime) summary.time = l.preferredWorkoutTime;
    if (Object.keys(summary).length > 0) out.schedule = summary;
  }

  const np = context.nutritionPreferences;
  if (np) {
    const summary: Record<string, unknown> = {};
    if (np.dietType) summary.diet = np.dietType;
    if (np.foodAllergies?.length) summary.allergies = np.foodAllergies;
    if (np.dietaryRestrictions?.length) summary.restrictions = np.dietaryRestrictions;
    if (np.foodPreferences) summary.prefs = np.foodPreferences.slice(0, 120);
    if (Object.keys(summary).length > 0) out.nutrition = summary;
  }

  const sp = context.safetyProfile;
  if (sp) {
    const summary: Record<string, unknown> = {};
    if (sp.injuries) summary.injuries = sp.injuries.slice(0, 160);
    if (sp.exerciseLimitations) summary.limits = sp.exerciseLimitations.slice(0, 160);
    if (sp.healthRestrictions) summary.health = sp.healthRestrictions.slice(0, 160);
    if (Object.keys(summary).length > 0) out.safety = summary;
  }

  const t = context.targets;
  if (t) {
    const summary: Record<string, unknown> = {};
    if (t.calorieTarget != null) summary.kcal = t.calorieTarget;
    if (t.proteinTargetG != null) summary.proteinG = t.proteinTargetG;
    if (t.carbsTargetG != null) summary.carbsG = t.carbsTargetG;
    if (t.fatTargetG != null) summary.fatG = t.fatTargetG;
    if (t.waterTargetMl != null) summary.waterMl = t.waterTargetMl;
    if (t.weeklyWorkoutTarget != null) summary.workoutsWk = t.weeklyWorkoutTarget;
    if (Object.keys(summary).length > 0) out.targets = summary;
  }

  const wp = context.activeWorkoutPlan;
  if (wp) {
    const exercises = (wp.todayExercises ?? [])
      .slice(0, 6)
      .map((ex) => `${ex.name} ${ex.sets}x${ex.reps}`);
    out.workoutPlan = {
      name: wp.name,
      daysWk: wp.daysPerWeek,
      today: wp.todayIsRecovery ? "Recovery day" : wp.todayTitle ?? null,
      ...(exercises.length > 0 ? { todayEx: exercises } : {}),
    };
  }

  const mp = context.activeMealPlan;
  if (mp) {
    out.mealPlan = {
      name: mp.name,
      diet: mp.dietType,
      kcal: mp.calorieTarget,
      proteinG: mp.proteinTargetG,
      ...(mp.todayMealsSummary?.length
        ? { meals: mp.todayMealsSummary.slice(0, 6) }
        : {}),
    };
  }

  const dt = context.dailyTracking;
  if (dt) {
    const summary: Record<string, unknown> = {};
    if ((dt.caloriesConsumedToday ?? 0) > 0) summary.kcalToday = dt.caloriesConsumedToday;
    if ((dt.proteinConsumedTodayG ?? 0) > 0) summary.proteinTodayG = dt.proteinConsumedTodayG;
    if ((dt.waterConsumedTodayMl ?? 0) > 0) summary.waterTodayMl = dt.waterConsumedTodayMl;
    if (dt.todayWorkoutStatus) summary.todayWorkout = dt.todayWorkoutStatus;
    if (dt.workoutsCompletedLast7Days != null) summary.workouts7d = dt.workoutsCompletedLast7Days;
    if (dt.workoutsCompletedLast30Days != null) summary.workouts30d = dt.workoutsCompletedLast30Days;
    if (dt.totalTrainingMinLast7Days != null && dt.totalTrainingMinLast7Days > 0) {
      summary.trainMin7d = dt.totalTrainingMinLast7Days;
    }
    if (dt.avgSleepHoursLast7Days != null) summary.avgSleep7d = dt.avgSleepHoursLast7Days;
    if (dt.latestWeightKg != null) summary.latestWtKg = dt.latestWeightKg;
    if (dt.weightDelta7dKg != null) summary.wtDelta7d = dt.weightDelta7dKg;
    if (dt.weightDelta30dKg != null) summary.wtDelta30d = dt.weightDelta30dKg;
    if (Object.keys(summary).length > 0) out.logs = summary;
  }

  return Object.keys(out).length > 0 ? out : null;
}

export function deriveUsedContextLabels(
  context: CoachContext | null | undefined,
): string[] {
  if (!context) return [];
  const labels: string[] = [];
  if (context.profile?.goalFocus || context.profile?.experienceLevel) {
    labels.push("Fitness profile");
  }
  if (context.targets?.calorieTarget || context.targets?.proteinTargetG) {
    labels.push("Daily targets");
  }
  if (context.nutritionPreferences?.dietType) {
    labels.push("Diet preferences");
  }
  if (context.activeWorkoutPlan) {
    labels.push("Workout plan");
  }
  if (context.activeMealPlan) {
    labels.push("Meal plan");
  }
  if (
    context.dailyTracking &&
    ((context.dailyTracking.todayMealEntriesCount ?? 0) > 0 ||
      (context.dailyTracking.waterConsumedTodayMl ?? 0) > 0 ||
      (context.dailyTracking.workoutsCompletedLast7Days ?? 0) > 0 ||
      context.dailyTracking.latestWeightKg != null)
  ) {
    labels.push("Recent logs");
  }
  if (
    context.safetyProfile?.injuries ||
    context.safetyProfile?.exerciseLimitations ||
    context.safetyProfile?.healthRestrictions
  ) {
    labels.push("Safety profile");
  }
  return labels.slice(0, 6);
}
