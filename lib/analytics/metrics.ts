import type { Database, UnitSystem } from "@/types/database";
import { kgToLbs } from "@/lib/onboarding/validation";

export type AnalyticsProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type AnalyticsTargetsRow = Database["public"]["Tables"]["daily_targets"]["Row"];
export type AnalyticsMealRow = Database["public"]["Tables"]["meal_logs"]["Row"];
export type AnalyticsWaterRow = Database["public"]["Tables"]["water_logs"]["Row"];
export type AnalyticsWeightRow = Database["public"]["Tables"]["weight_logs"]["Row"];
export type AnalyticsWorkoutRow = Database["public"]["Tables"]["workout_sessions"]["Row"];
export type AnalyticsSleepRow = Database["public"]["Tables"]["sleep_logs"]["Row"];
export type AnalyticsCompletionRow = Pick<
  Database["public"]["Tables"]["exercise_completions"]["Row"],
  "id" | "completed_date"
>;

export type AnalyticsPreset = "7d" | "30d" | "90d" | "custom";

export interface AnalyticsRawDataset {
  startDate: string;
  endDate: string;
  prevStartDate: string;
  prevEndDate: string;
  profile: AnalyticsProfileRow | null;
  targets: AnalyticsTargetsRow | null;
  meals: AnalyticsMealRow[];
  waterLogs: AnalyticsWaterRow[];
  weightLogs: AnalyticsWeightRow[];
  workouts: AnalyticsWorkoutRow[];
  sleepLogs: AnalyticsSleepRow[];
  exerciseCompletions: AnalyticsCompletionRow[];
  // Extended history (up to 180 days) used for monthly consistency chart & milestones
  historyMealsDates: string[];
  historyWaterDates: string[];
  historySleepDates: string[];
  historyWorkouts: AnalyticsWorkoutRow[];
  historyWeights: AnalyticsWeightRow[];
  sleepTableAvailable: boolean;
}

export interface DailyAnalyticsPoint {
  date: string;
  label: string;
  weightKg: number | null;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  waterMl: number | null;
  sleepHours: number | null;
  completedWorkouts: number;
  workoutMinutes: number;
  exercisesCompleted: number;
  mealEntries: number;
  isActiveDay: boolean;
}

export interface WeeklyWorkoutPoint {
  weekStart: string;
  weekLabel: string;
  completedSessions: number;
  skippedSessions: number;
  totalMinutes: number;
  exercisesCompleted: number;
  targetSessions: number | null;
}

export interface MonthlyConsistencyPoint {
  monthKey: string;
  monthLabel: string;
  daysInWindow: number;
  activeDays: number;
  consistencyPct: number;
  workoutDays: number;
  completedSessions: number;
  mealLoggedDays: number;
  waterLoggedDays: number;
  sleepLoggedDays: number;
}

export interface PeriodSummary {
  startDate: string;
  endDate: string;
  totalDays: number;
  activeDays: number;
  consistencyPct: number;
  latestWeightKg: number | null;
  earliestWeightKg: number | null;
  weightChangeKg: number | null;
  weightEntriesCount: number;
  avgCalories: number | null;
  caloriesLoggedDays: number;
  caloriesWithinTargetDays: number;
  avgProteinG: number | null;
  proteinLoggedDays: number;
  proteinTargetHitDays: number;
  avgWaterMl: number | null;
  waterLoggedDays: number;
  waterTargetHitDays: number;
  avgSleepHours: number | null;
  sleepLoggedDays: number;
  completedWorkouts: number;
  workoutDays: number;
  totalWorkoutMinutes: number;
  exercisesCompleted: number;
  expectedWorkoutsInPeriod: number | null;
  workoutAdherencePct: number | null;
}

export interface GoalCompletionItem {
  id: string;
  label: string;
  progressPct: number | null;
  currentText: string;
  targetText: string;
  statusLabel: string;
  basis: "observed" | "estimate";
  note: string;
}

export interface MilestoneItem {
  id: string;
  title: string;
  category: "Tracking" | "Workouts" | "Nutrition" | "Hydration" | "Recovery" | "Weight";
  description: string;
  achieved: boolean;
  currentValue: number;
  targetValue: number;
  unit: string;
  achievedDate: string | null;
}

export interface TrendExplanation {
  id: string;
  title: string;
  basis: "observed" | "estimate";
  summary: string;
  detail: string;
}

export function getLocalIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const date = parseIsoDate(isoDate);
  date.setDate(date.getDate() + deltaDays);
  return getLocalIsoDate(date);
}

export function daysBetweenInclusive(startDate: string, endDate: string): number {
  const start = parseIsoDate(startDate);
  const end = parseIsoDate(endDate);
  const diffMs = end.getTime() - start.getTime();
  return Math.max(1, Math.round(diffMs / 86400000) + 1);
}

export function enumerateIsoDates(startDate: string, endDate: string): string[] {
  const count = Math.min(366, daysBetweenInclusive(startDate, endDate));
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    out.push(shiftIsoDate(startDate, i));
  }
  return out;
}

export function formatShortDate(isoDate: string): string {
  const date = parseIsoDate(isoDate);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, 1);
  return date.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
}

export function getMondayWeekStartIso(isoDate: string): string {
  const date = parseIsoDate(isoDate);
  const day = date.getDay(); // 0=Sun, 1=Mon
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return getLocalIsoDate(date);
}

export function getPresetBounds(
  preset: Exclude<AnalyticsPreset, "custom">,
  endDate: string,
): { startDate: string; endDate: string } {
  const days = preset === "7d" ? 7 : preset === "30d" ? 30 : 90;
  return {
    startDate: shiftIsoDate(endDate, -(days - 1)),
    endDate,
  };
}

export function getPreviousPeriodBounds(
  startDate: string,
  endDate: string,
): { prevStartDate: string; prevEndDate: string } {
  const span = daysBetweenInclusive(startDate, endDate);
  const prevEndDate = shiftIsoDate(startDate, -1);
  const prevStartDate = shiftIsoDate(prevEndDate, -(span - 1));
  return { prevStartDate, prevEndDate };
}

export function formatDelta(
  current: number | null,
  previous: number | null,
  unit: string,
  decimals = 0,
): string | null {
  if (current == null || previous == null) return null;
  const diff = current - previous;
  const factor = 10 ** decimals;
  const rounded = Math.round(diff * factor) / factor;
  if (rounded === 0) return `0${unit ? ` ${unit}` : ""} vs prior`;
  const sign = rounded > 0 ? "+" : "";
  return `${sign}${decimals > 0 ? rounded.toFixed(decimals) : rounded.toLocaleString()}${unit ? ` ${unit}` : ""} vs prior`;
}

export function convertWeightValue(kg: number, unit: UnitSystem): number {
  return unit === "metric" ? Math.round(kg * 10) / 10 : kgToLbs(kg);
}

export function buildDailySeries(
  startDate: string,
  endDate: string,
  meals: AnalyticsMealRow[],
  waterLogs: AnalyticsWaterRow[],
  weightLogs: AnalyticsWeightRow[],
  workouts: AnalyticsWorkoutRow[],
  sleepLogs: AnalyticsSleepRow[],
  exerciseCompletions: AnalyticsCompletionRow[],
): DailyAnalyticsPoint[] {
  const dates = enumerateIsoDates(startDate, endDate);

  const mealsByDate = new Map<string, AnalyticsMealRow[]>();
  for (const row of meals) {
    if (row.logged_date < startDate || row.logged_date > endDate) continue;
    const list = mealsByDate.get(row.logged_date) ?? [];
    list.push(row);
    mealsByDate.set(row.logged_date, list);
  }

  const waterByDate = new Map<string, number>();
  for (const row of waterLogs) {
    if (row.logged_date < startDate || row.logged_date > endDate) continue;
    waterByDate.set(
      row.logged_date,
      (waterByDate.get(row.logged_date) ?? 0) + Number(row.amount_ml || 0),
    );
  }

  // Latest weigh-in per date (sorted by created_at)
  const sortedWeights = [...weightLogs]
    .filter((w) => w.logged_date >= startDate && w.logged_date <= endDate)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const weightByDate = new Map<string, number>();
  for (const row of sortedWeights) {
    weightByDate.set(row.logged_date, Number(row.weight_kg));
  }

  const workoutByDate = new Map<string, { completed: number; minutes: number }>();
  for (const row of workouts) {
    if (row.session_date < startDate || row.session_date > endDate) continue;
    if (row.status !== "completed") continue;
    const curr = workoutByDate.get(row.session_date) ?? { completed: 0, minutes: 0 };
    curr.completed += 1;
    curr.minutes += Number(row.duration_min || 0);
    workoutByDate.set(row.session_date, curr);
  }

  const sleepByDate = new Map<string, number>();
  for (const row of sleepLogs) {
    if (row.logged_date < startDate || row.logged_date > endDate) continue;
    sleepByDate.set(row.logged_date, Number(row.duration_hours));
  }

  const completionsByDate = new Map<string, number>();
  for (const row of exerciseCompletions) {
    if (row.completed_date < startDate || row.completed_date > endDate) continue;
    completionsByDate.set(
      row.completed_date,
      (completionsByDate.get(row.completed_date) ?? 0) + 1,
    );
  }

  return dates.map((date) => {
    const dayMeals = mealsByDate.get(date) ?? [];
    const hasMeals = dayMeals.length > 0;
    const calories = hasMeals
      ? Math.round(dayMeals.reduce((sum, m) => sum + Number(m.calories || 0), 0))
      : null;
    const proteinG = hasMeals
      ? Math.round(
          dayMeals.reduce((sum, m) => sum + Number(m.protein_g || 0), 0) * 10,
        ) / 10
      : null;
    const carbsG = hasMeals
      ? Math.round(
          dayMeals.reduce((sum, m) => sum + Number(m.carbs_g || 0), 0) * 10,
        ) / 10
      : null;
    const fatG = hasMeals
      ? Math.round(
          dayMeals.reduce((sum, m) => sum + Number(m.fat_g || 0), 0) * 10,
        ) / 10
      : null;

    const waterMl = waterByDate.has(date) ? Math.round(waterByDate.get(date)!) : null;
    const weightKg = weightByDate.has(date) ? Math.round(weightByDate.get(date)! * 10) / 10 : null;
    const sleepHours = sleepByDate.has(date)
      ? Math.round(sleepByDate.get(date)! * 100) / 100
      : null;
    const wo = workoutByDate.get(date) ?? { completed: 0, minutes: 0 };
    const exercisesCompleted = completionsByDate.get(date) ?? 0;

    const isActiveDay =
      hasMeals || waterMl != null || weightKg != null || sleepHours != null || wo.completed > 0 || exercisesCompleted > 0;

    return {
      date,
      label: formatShortDate(date),
      weightKg,
      calories,
      proteinG,
      carbsG,
      fatG,
      waterMl,
      sleepHours,
      completedWorkouts: wo.completed,
      workoutMinutes: wo.minutes,
      exercisesCompleted,
      mealEntries: dayMeals.length,
      isActiveDay,
    };
  });
}

export function summarizePeriod(
  startDate: string,
  endDate: string,
  daily: DailyAnalyticsPoint[],
  weightLogs: AnalyticsWeightRow[],
  targets: AnalyticsTargetsRow | null,
  profile: AnalyticsProfileRow | null,
): PeriodSummary {
  const totalDays = daysBetweenInclusive(startDate, endDate);
  const activeDays = daily.filter((d) => d.isActiveDay).length;
  const consistencyPct = Math.round((activeDays / totalDays) * 100);

  const periodWeights = [...weightLogs]
    .filter((w) => w.logged_date >= startDate && w.logged_date <= endDate)
    .sort((a, b) => {
      const dateCmp = a.logged_date.localeCompare(b.logged_date);
      return dateCmp !== 0 ? dateCmp : a.created_at.localeCompare(b.created_at);
    });

  const earliestWeightKg =
    periodWeights.length > 0 ? Number(periodWeights[0].weight_kg) : null;
  const latestWeightKg =
    periodWeights.length > 0
      ? Number(periodWeights[periodWeights.length - 1].weight_kg)
      : null;
  const weightChangeKg =
    periodWeights.length >= 2 && earliestWeightKg != null && latestWeightKg != null
      ? Math.round((latestWeightKg - earliestWeightKg) * 10) / 10
      : null;

  const calDays = daily.filter((d) => d.calories != null);
  const avgCalories =
    calDays.length > 0
      ? Math.round(calDays.reduce((s, d) => s + (d.calories ?? 0), 0) / calDays.length)
      : null;
  const calTarget = targets?.calorie_target ?? null;
  const caloriesWithinTargetDays =
    calTarget != null
      ? calDays.filter(
          (d) =>
            d.calories != null &&
            Math.abs(d.calories - calTarget) <= Math.max(150, calTarget * 0.1),
        ).length
      : 0;

  const protDays = daily.filter((d) => d.proteinG != null);
  const avgProteinG =
    protDays.length > 0
      ? Math.round(
          (protDays.reduce((s, d) => s + (d.proteinG ?? 0), 0) / protDays.length) * 10,
        ) / 10
      : null;
  const protTarget = targets?.protein_target_g ?? null;
  const proteinTargetHitDays =
    protTarget != null
      ? protDays.filter((d) => (d.proteinG ?? 0) >= protTarget * 0.9).length
      : 0;

  const waterDays = daily.filter((d) => d.waterMl != null);
  const avgWaterMl =
    waterDays.length > 0
      ? Math.round(waterDays.reduce((s, d) => s + (d.waterMl ?? 0), 0) / waterDays.length)
      : null;
  const waterTarget = targets?.water_target_ml ?? null;
  const waterTargetHitDays =
    waterTarget != null
      ? waterDays.filter((d) => (d.waterMl ?? 0) >= waterTarget).length
      : 0;

  const sleepDays = daily.filter((d) => d.sleepHours != null);
  const avgSleepHours =
    sleepDays.length > 0
      ? Math.round(
          (sleepDays.reduce((s, d) => s + (d.sleepHours ?? 0), 0) / sleepDays.length) * 10,
        ) / 10
      : null;

  const completedWorkouts = daily.reduce((s, d) => s + d.completedWorkouts, 0);
  const workoutDays = daily.filter((d) => d.completedWorkouts > 0).length;
  const totalWorkoutMinutes = daily.reduce((s, d) => s + d.workoutMinutes, 0);
  const exercisesCompleted = daily.reduce((s, d) => s + d.exercisesCompleted, 0);

  const weeklyTarget =
    targets?.weekly_workout_target ?? profile?.weekly_days ?? null;
  const expectedWorkoutsInPeriod =
    weeklyTarget != null && weeklyTarget > 0
      ? Math.max(1, Math.round((weeklyTarget * totalDays) / 7))
      : null;
  const workoutAdherencePct =
    expectedWorkoutsInPeriod != null
      ? Math.min(100, Math.round((completedWorkouts / expectedWorkoutsInPeriod) * 100))
      : null;

  return {
    startDate,
    endDate,
    totalDays,
    activeDays,
    consistencyPct,
    latestWeightKg,
    earliestWeightKg,
    weightChangeKg,
    weightEntriesCount: periodWeights.length,
    avgCalories,
    caloriesLoggedDays: calDays.length,
    caloriesWithinTargetDays,
    avgProteinG,
    proteinLoggedDays: protDays.length,
    proteinTargetHitDays,
    avgWaterMl,
    waterLoggedDays: waterDays.length,
    waterTargetHitDays,
    avgSleepHours,
    sleepLoggedDays: sleepDays.length,
    completedWorkouts,
    workoutDays,
    totalWorkoutMinutes,
    exercisesCompleted,
    expectedWorkoutsInPeriod,
    workoutAdherencePct,
  };
}

export function buildWeeklyWorkoutSeries(
  startDate: string,
  endDate: string,
  workouts: AnalyticsWorkoutRow[],
  exerciseCompletions: AnalyticsCompletionRow[],
  weeklyTarget: number | null,
): WeeklyWorkoutPoint[] {
  const firstWeek = getMondayWeekStartIso(startDate);
  const lastWeek = getMondayWeekStartIso(endDate);
  const buckets = new Map<string, WeeklyWorkoutPoint>();

  let cursor = firstWeek;
  let guard = 0;
  while (cursor <= lastWeek && guard < 28) {
    buckets.set(cursor, {
      weekStart: cursor,
      weekLabel: formatShortDate(cursor),
      completedSessions: 0,
      skippedSessions: 0,
      totalMinutes: 0,
      exercisesCompleted: 0,
      targetSessions: weeklyTarget,
    });
    cursor = shiftIsoDate(cursor, 7);
    guard += 1;
  }

  for (const row of workouts) {
    if (row.session_date < startDate || row.session_date > endDate) continue;
    const wk = getMondayWeekStartIso(row.session_date);
    const bucket = buckets.get(wk);
    if (!bucket) continue;
    if (row.status === "completed") {
      bucket.completedSessions += 1;
      bucket.totalMinutes += Number(row.duration_min || 0);
    } else if (row.status === "skipped") {
      bucket.skippedSessions += 1;
    }
  }

  for (const row of exerciseCompletions) {
    if (row.completed_date < startDate || row.completed_date > endDate) continue;
    const wk = getMondayWeekStartIso(row.completed_date);
    const bucket = buckets.get(wk);
    if (bucket) {
      bucket.exercisesCompleted += 1;
    }
  }

  return Array.from(buckets.values());
}

export function buildMonthlyConsistencySeries(
  endDate: string,
  historyMealsDates: string[],
  historyWaterDates: string[],
  historySleepDates: string[],
  historyWorkouts: AnalyticsWorkoutRow[],
  historyWeights: AnalyticsWeightRow[],
  monthsBack = 6,
): MonthlyConsistencyPoint[] {
  const end = parseIsoDate(endDate);
  const months: Array<{
    monthKey: string;
    monthLabel: string;
    daysInWindow: number;
    activeSet: Set<string>;
    workoutDaySet: Set<string>;
    completedSessions: number;
    mealDaySet: Set<string>;
    waterDaySet: Set<string>;
    sleepDaySet: Set<string>;
  }> = [];

  for (let i = monthsBack - 1; i >= 0; i -= 1) {
    const dt = new Date(end.getFullYear(), end.getMonth() - i, 1);
    const year = dt.getFullYear();
    const monthIndex = dt.getMonth();
    const monthKey = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
    const isCurrentMonth =
      year === end.getFullYear() && monthIndex === end.getMonth();
    const totalMonthDays = new Date(year, monthIndex + 1, 0).getDate();
    const daysInWindow = isCurrentMonth ? end.getDate() : totalMonthDays;

    months.push({
      monthKey,
      monthLabel: formatMonthLabel(monthKey),
      daysInWindow: Math.max(1, daysInWindow),
      activeSet: new Set(),
      workoutDaySet: new Set(),
      completedSessions: 0,
      mealDaySet: new Set(),
      waterDaySet: new Set(),
      sleepDaySet: new Set(),
    });
  }

  const bucketMap = new Map(months.map((m) => [m.monthKey, m]));

  const addDay = (isoDate: string, type: "meal" | "water" | "sleep" | "weight") => {
    if (isoDate > endDate) return;
    const key = isoDate.slice(0, 7);
    const bucket = bucketMap.get(key);
    if (!bucket) return;
    bucket.activeSet.add(isoDate);
    if (type === "meal") bucket.mealDaySet.add(isoDate);
    if (type === "water") bucket.waterDaySet.add(isoDate);
    if (type === "sleep") bucket.sleepDaySet.add(isoDate);
  };

  for (const d of historyMealsDates) addDay(d, "meal");
  for (const d of historyWaterDates) addDay(d, "water");
  for (const d of historySleepDates) addDay(d, "sleep");
  for (const w of historyWeights) addDay(w.logged_date, "weight");

  for (const wo of historyWorkouts) {
    if (wo.session_date > endDate || wo.status !== "completed") continue;
    const key = wo.session_date.slice(0, 7);
    const bucket = bucketMap.get(key);
    if (!bucket) continue;
    bucket.activeSet.add(wo.session_date);
    bucket.workoutDaySet.add(wo.session_date);
    bucket.completedSessions += 1;
  }

  return months.map((m) => ({
    monthKey: m.monthKey,
    monthLabel: m.monthLabel,
    daysInWindow: m.daysInWindow,
    activeDays: m.activeSet.size,
    consistencyPct: Math.min(100, Math.round((m.activeSet.size / m.daysInWindow) * 100)),
    workoutDays: m.workoutDaySet.size,
    completedSessions: m.completedSessions,
    mealLoggedDays: m.mealDaySet.size,
    waterLoggedDays: m.waterDaySet.size,
    sleepLoggedDays: m.sleepDaySet.size,
  }));
}

export function buildGoalIndicators(
  summary: PeriodSummary,
  dataset: AnalyticsRawDataset,
  unitSystem: UnitSystem,
): GoalCompletionItem[] {
  const { profile, targets, historyWeights } = dataset;
  const items: GoalCompletionItem[] = [];

  // 1. Weight goal completion
  const sortedHistoryWeights = [...historyWeights].sort((a, b) =>
    a.logged_date.localeCompare(b.logged_date),
  );
  const startWeight =
    sortedHistoryWeights.length > 0
      ? Number(sortedHistoryWeights[0].weight_kg)
      : profile?.weight_kg ?? null;
  const currentWeight =
    sortedHistoryWeights.length > 0
      ? Number(sortedHistoryWeights[sortedHistoryWeights.length - 1].weight_kg)
      : profile?.weight_kg ?? null;
  const targetWeight = profile?.target_weight_kg ?? null;

  const formatWt = (kg: number | null) =>
    kg == null
      ? "Not set"
      : `${convertWeightValue(kg, unitSystem)} ${unitSystem === "metric" ? "kg" : "lbs"}`;

  if (startWeight != null && currentWeight != null && targetWeight != null) {
    const totalDistance = Math.abs(targetWeight - startWeight);
    const remaining = Math.abs(targetWeight - currentWeight);
    if (totalDistance < 0.1) {
      items.push({
        id: "weight-goal",
        label: "Body weight target",
        progressPct: 100,
        currentText: formatWt(currentWeight),
        targetText: formatWt(targetWeight),
        statusLabel: "At target",
        basis: "observed",
        note: "Observed weigh-in is within 0.1 kg of your saved target weight.",
      });
    } else {
      const movedTowardGoal =
        targetWeight < startWeight
          ? startWeight - currentWeight
          : currentWeight - startWeight;
      const pct = Math.max(0, Math.min(100, Math.round((movedTowardGoal / totalDistance) * 100)));
      const reached =
        (targetWeight < startWeight && currentWeight <= targetWeight) ||
        (targetWeight > startWeight && currentWeight >= targetWeight);
      items.push({
        id: "weight-goal",
        label: "Body weight target",
        progressPct: reached ? 100 : pct,
        currentText: formatWt(currentWeight),
        targetText: formatWt(targetWeight),
        statusLabel: reached ? "Achieved" : `${formatWt(remaining)} remaining`,
        basis: "observed",
        note:
          sortedHistoryWeights.length >= 2
            ? `Based on ${sortedHistoryWeights.length} observed weigh-ins since ${formatShortDate(sortedHistoryWeights[0].logged_date)}.`
            : "Baseline uses your profile weight until additional weigh-ins are recorded.",
      });
    }
  } else {
    items.push({
      id: "weight-goal",
      label: "Body weight target",
      progressPct: null,
      currentText: formatWt(currentWeight),
      targetText: "Not set",
      statusLabel: "Needs target",
      basis: "observed",
      note: "Set a target weight in Profile to track percentage progress.",
    });
  }

  // 2. Workout adherence
  const weeklyTarget = targets?.weekly_workout_target ?? profile?.weekly_days ?? null;
  items.push({
    id: "workout-adherence",
    label: "Workout consistency",
    progressPct: summary.workoutAdherencePct,
    currentText: `${summary.completedWorkouts} completed`,
    targetText:
      summary.expectedWorkoutsInPeriod != null
        ? `${summary.expectedWorkoutsInPeriod} planned (${weeklyTarget}/wk)`
        : "No weekly target",
    statusLabel:
      summary.workoutAdherencePct != null
        ? summary.workoutAdherencePct >= 100
          ? "On target"
          : `${summary.workoutAdherencePct}% complete`
        : "Needs target",
    basis: "observed",
    note: `Observed across ${formatShortDate(summary.startDate)} – ${formatShortDate(summary.endDate)}.`,
  });

  // 3. Protein adherence
  const proteinTarget = targets?.protein_target_g ?? null;
  const proteinPct =
    proteinTarget != null && summary.avgProteinG != null
      ? Math.min(100, Math.round((summary.avgProteinG / proteinTarget) * 100))
      : null;
  items.push({
    id: "protein-goal",
    label: "Daily protein average",
    progressPct: proteinPct,
    currentText: summary.avgProteinG != null ? `${summary.avgProteinG} g` : "No meal logs",
    targetText: proteinTarget != null ? `${proteinTarget} g target` : "Not set",
    statusLabel:
      proteinPct != null
        ? `${summary.proteinTargetHitDays}/${summary.proteinLoggedDays} logged days ≥90%`
        : "Insufficient data",
    basis: "estimate",
    note: "Daily intake is observed from logged meals; protein target is an estimate from your nutrition settings.",
  });

  // 4. Calorie alignment
  const calorieTarget = targets?.calorie_target ?? null;
  const calPct =
    calorieTarget != null && summary.caloriesLoggedDays > 0
      ? Math.round((summary.caloriesWithinTargetDays / summary.caloriesLoggedDays) * 100)
      : null;
  items.push({
    id: "calorie-goal",
    label: "Calorie target alignment",
    progressPct: calPct,
    currentText:
      summary.avgCalories != null
        ? `${summary.avgCalories.toLocaleString()} kcal avg`
        : "No meal logs",
    targetText:
      calorieTarget != null
        ? `${calorieTarget.toLocaleString()} kcal (±10%)`
        : "Not set",
    statusLabel:
      calPct != null
        ? `${summary.caloriesWithinTargetDays}/${summary.caloriesLoggedDays} logged days in range`
        : "Insufficient data",
    basis: "estimate",
    note: "Compares observed meal logs to your estimated daily calorie target.",
  });

  // 5. Hydration consistency
  const waterTarget = targets?.water_target_ml ?? null;
  const waterPct =
    waterTarget != null && summary.avgWaterMl != null
      ? Math.min(100, Math.round((summary.avgWaterMl / waterTarget) * 100))
      : null;
  items.push({
    id: "hydration-goal",
    label: "Hydration target",
    progressPct: waterPct,
    currentText:
      summary.avgWaterMl != null ? `${(summary.avgWaterMl / 1000).toFixed(2)} L avg` : "No logs",
    targetText: waterTarget != null ? `${(waterTarget / 1000).toFixed(1)} L / day` : "Not set",
    statusLabel:
      waterPct != null
        ? `${summary.waterTargetHitDays}/${summary.waterLoggedDays} logged days met`
        : "Insufficient data",
    basis: "observed",
    note:
      summary.waterLoggedDays > 0
        ? `Average computed across ${summary.waterLoggedDays} logged hydration day(s).`
        : "Log water intake in Daily Tracker to see progress.",
  });

  return items;
}

export function buildPersonalMilestones(
  dataset: AnalyticsRawDataset,
): MilestoneItem[] {
  const {
    profile,
    targets,
    historyMealsDates,
    historyWaterDates,
    historySleepDates,
    historyWorkouts,
    historyWeights,
    sleepLogs,
    meals,
    waterLogs,
  } = dataset;

  const activeDates = Array.from(
    new Set([
      ...historyMealsDates,
      ...historyWaterDates,
      ...historySleepDates,
      ...historyWeights.map((w) => w.logged_date),
      ...historyWorkouts
        .filter((w) => w.status === "completed")
        .map((w) => w.session_date),
    ]),
  ).sort();

  const completedWorkouts = historyWorkouts
    .filter((w) => w.status === "completed")
    .sort((a, b) => a.session_date.localeCompare(b.session_date));

  const sortedWeights = [...historyWeights].sort((a, b) =>
    a.logged_date.localeCompare(b.logged_date),
  );

  // Protein & water hit days from loaded period records
  const proteinByDate = new Map<string, number>();
  for (const m of meals) {
    proteinByDate.set(
      m.logged_date,
      (proteinByDate.get(m.logged_date) ?? 0) + Number(m.protein_g || 0),
    );
  }
  const proteinTarget = targets?.protein_target_g ?? null;
  const proteinHitDates =
    proteinTarget != null
      ? Array.from(proteinByDate.entries())
          .filter(([, g]) => g >= proteinTarget * 0.9)
          .map(([date]) => date)
          .sort()
      : [];

  const waterByDate = new Map<string, number>();
  for (const w of waterLogs) {
    waterByDate.set(
      w.logged_date,
      (waterByDate.get(w.logged_date) ?? 0) + Number(w.amount_ml || 0),
    );
  }
  const waterTarget = targets?.water_target_ml ?? null;
  const waterHitDates =
    waterTarget != null
      ? Array.from(waterByDate.entries())
          .filter(([, ml]) => ml >= waterTarget)
          .map(([date]) => date)
          .sort()
      : [];

  const sevenHourSleepDates = sleepLogs
    .filter((s) => Number(s.duration_hours) >= 7)
    .map((s) => s.logged_date)
    .sort();

  const totalTrainingHours =
    Math.round(
      (completedWorkouts.reduce((s, w) => s + Number(w.duration_min || 0), 0) / 60) * 10,
    ) / 10;

  const targetWeight = profile?.target_weight_kg ?? null;
  const weightGoalReached = (() => {
    if (sortedWeights.length < 2 || targetWeight == null) return false;
    const start = Number(sortedWeights[0].weight_kg);
    const latest = Number(sortedWeights[sortedWeights.length - 1].weight_kg);
    if (targetWeight < start) return latest <= targetWeight;
    if (targetWeight > start) return latest >= targetWeight;
    return Math.abs(latest - targetWeight) <= 0.1;
  })();

  const milestones: MilestoneItem[] = [
    {
      id: "first-weigh-in",
      title: "First body weight check-in",
      category: "Weight",
      description: "Establish a real baseline weigh-in.",
      achieved: sortedWeights.length >= 1,
      currentValue: Math.min(1, sortedWeights.length),
      targetValue: 1,
      unit: "log",
      achievedDate: sortedWeights[0]?.logged_date ?? null,
    },
    {
      id: "first-workout",
      title: "First completed workout",
      category: "Workouts",
      description: "Complete and record your first training session.",
      achieved: completedWorkouts.length >= 1,
      currentValue: Math.min(1, completedWorkouts.length),
      targetValue: 1,
      unit: "session",
      achievedDate: completedWorkouts[0]?.session_date ?? null,
    },
    {
      id: "active-7-days",
      title: "7 active tracking days",
      category: "Tracking",
      description: "Log nutrition, water, sleep, weight, or a workout across 7 distinct days.",
      achieved: activeDates.length >= 7,
      currentValue: Math.min(7, activeDates.length),
      targetValue: 7,
      unit: "days",
      achievedDate: activeDates[6] ?? null,
    },
    {
      id: "active-30-days",
      title: "30 active tracking days",
      category: "Tracking",
      description: "Build a durable tracking habit across 30 recorded days (last 180 days).",
      achieved: activeDates.length >= 30,
      currentValue: Math.min(30, activeDates.length),
      targetValue: 30,
      unit: "days",
      achievedDate: activeDates[29] ?? null,
    },
    {
      id: "workouts-10",
      title: "10 workouts completed",
      category: "Workouts",
      description: "Accumulate 10 completed workout sessions.",
      achieved: completedWorkouts.length >= 10,
      currentValue: Math.min(10, completedWorkouts.length),
      targetValue: 10,
      unit: "sessions",
      achievedDate: completedWorkouts[9]?.session_date ?? null,
    },
    {
      id: "training-10h",
      title: "10 hours of logged training",
      category: "Workouts",
      description: "Total recorded duration from completed workout sessions.",
      achieved: totalTrainingHours >= 10,
      currentValue: Math.min(10, totalTrainingHours),
      targetValue: 10,
      unit: "hrs",
      achievedDate: null,
    },
    {
      id: "protein-5-days",
      title: "5 days meeting protein target",
      category: "Nutrition",
      description: "Reach at least 90% of your daily protein target across logged meals.",
      achieved: proteinTarget != null && proteinHitDates.length >= 5,
      currentValue: Math.min(5, proteinHitDates.length),
      targetValue: 5,
      unit: "days",
      achievedDate: proteinHitDates[4] ?? null,
    },
    {
      id: "water-7-days",
      title: "7 hydration target days",
      category: "Hydration",
      description: "Meet or exceed your personal daily water target.",
      achieved: waterTarget != null && waterHitDates.length >= 7,
      currentValue: Math.min(7, waterHitDates.length),
      targetValue: 7,
      unit: "days",
      achievedDate: waterHitDates[6] ?? null,
    },
    {
      id: "sleep-7-nights",
      title: "7 nights with 7+ hrs sleep",
      category: "Recovery",
      description: "Record at least 7 hours of sleep on 7 separate nights.",
      achieved: sevenHourSleepDates.length >= 7,
      currentValue: Math.min(7, sevenHourSleepDates.length),
      targetValue: 7,
      unit: "nights",
      achievedDate: sevenHourSleepDates[6] ?? null,
    },
  ];

  if (targetWeight != null) {
    milestones.push({
      id: "weight-target-reached",
      title: "Target body weight reached",
      category: "Weight",
      description: "Record a weigh-in matching or crossing your target weight.",
      achieved: weightGoalReached,
      currentValue: weightGoalReached ? 1 : 0,
      targetValue: 1,
      unit: "goal",
      achievedDate: weightGoalReached
        ? sortedWeights[sortedWeights.length - 1]?.logged_date ?? null
        : null,
    });
  }

  return milestones;
}

export function buildTrendExplanations(
  current: PeriodSummary,
  previous: PeriodSummary,
  targets: AnalyticsTargetsRow | null,
  profile: AnalyticsProfileRow | null,
  unitSystem: UnitSystem,
): TrendExplanation[] {
  const explanations: TrendExplanation[] = [];
  const wtUnit = unitSystem === "metric" ? "kg" : "lbs";

  // Weight trend
  if (current.weightEntriesCount >= 2 && current.weightChangeKg != null) {
    const convertedDelta =
      unitSystem === "metric"
        ? current.weightChangeKg
        : Math.round((current.weightChangeKg / 0.45359237) * 10) / 10;
    const direction =
      current.weightChangeKg < -0.1
        ? "downward"
        : current.weightChangeKg > 0.1
          ? "upward"
          : "steady";

    explanations.push({
      id: "weight-observed",
      title: `Weight trend is ${direction}`,
      basis: "observed",
      summary: `Observed change of ${convertedDelta > 0 ? "+" : ""}${convertedDelta} ${wtUnit} across ${current.weightEntriesCount} weigh-ins.`,
      detail: `Day-to-day body weight fluctuates with hydration, sodium, and meal timing. Multi-week patterns are more reliable than single entries.`,
    });

    // Optional honest pace estimate only if >= 14 days span & target weight set
    if (
      current.totalDays >= 14 &&
      profile?.target_weight_kg != null &&
      current.latestWeightKg != null &&
      Math.abs(current.weightChangeKg) >= 0.2
    ) {
      const weeklyRateKg = (current.weightChangeKg / current.totalDays) * 7;
      const diffToTargetKg = profile.target_weight_kg - current.latestWeightKg;
      if (weeklyRateKg * diffToTargetKg > 0) {
        const estimatedWeeks = Math.round(
          Math.abs(diffToTargetKg / weeklyRateKg) * 10,
        ) / 10;
        explanations.push({
          id: "weight-estimate",
          title: "Projected pace to target weight",
          basis: "estimate",
          summary: `Estimated ~${estimatedWeeks} weeks if the observed ${Math.abs(Math.round(weeklyRateKg * 100) / 100)} kg/week rate stayed constant.`,
          detail: `This is a linear mathematical estimate, not a guarantee. Actual progress naturally slows or varies with recovery, adherence, and metabolic adaptation.`,
        });
      }
    }
  } else {
    explanations.push({
      id: "weight-insufficient",
      title: "More weigh-ins needed for a weight trend",
      basis: "observed",
      summary: `Found ${current.weightEntriesCount} weigh-in${current.weightEntriesCount === 1 ? "" : "s"} in this date window.`,
      detail: "Record at least two weigh-ins across different days to evaluate an observed change.",
    });
  }

  // Nutrition & protein trend
  if (current.caloriesLoggedDays > 0 && current.avgCalories != null) {
    const calTarget = targets?.calorie_target ?? null;
    const calDiff = calTarget != null ? current.avgCalories - calTarget : null;
    const priorCalText =
      previous.avgCalories != null
        ? ` Compared to ${previous.avgCalories.toLocaleString()} kcal in the prior period (${current.avgCalories - previous.avgCalories >= 0 ? "+" : ""}${current.avgCalories - previous.avgCalories} kcal).`
        : "";

    explanations.push({
      id: "calories-observed",
      title: "Calorie and protein intake",
      basis: calTarget != null ? "estimate" : "observed",
      summary: `Observed average is ${current.avgCalories.toLocaleString()} kcal and ${current.avgProteinG ?? "—"} g protein across ${current.caloriesLoggedDays} logged day(s).${priorCalText}`,
      detail:
        calDiff != null
          ? `That averages ${Math.abs(calDiff).toLocaleString()} kcal ${calDiff > 0 ? "above" : "below"} your estimated daily target (${calTarget!.toLocaleString()} kcal). Missing days are excluded from averages so unlogged days do not skew your data.`
          : "Unlogged days are excluded from averages. Set daily nutrition targets in the Nutrition Planner to compare observed intake against an estimate.",
    });
  }

  // Workout trend
  const woDelta = current.completedWorkouts - previous.completedWorkouts;
  explanations.push({
    id: "workout-observed",
    title: "Training consistency",
    basis: "observed",
    summary: `Completed ${current.completedWorkouts} session(s) totaling ${current.totalWorkoutMinutes} min (${woDelta >= 0 ? "+" : ""}${woDelta} vs prior period).`,
    detail:
      current.expectedWorkoutsInPeriod != null
        ? `That represents ${current.workoutAdherencePct ?? 0}% of your planned ${current.expectedWorkoutsInPeriod} session(s) for this ${current.totalDays}-day window.`
        : "Set a weekly workout target in Profile or Settings to measure adherence percentages.",
  });

  // Sleep & recovery note
  if (current.sleepLoggedDays > 0 && current.avgSleepHours != null) {
    explanations.push({
      id: "sleep-observed",
      title: "Sleep duration",
      basis: "observed",
      summary: `Observed average of ${current.avgSleepHours} hrs across ${current.sleepLoggedDays} logged night(s).`,
      detail:
        current.avgSleepHours < 7
          ? "Average logged sleep is below 7 hours, which commonly affects recovery, appetite cues, and workout energy."
          : "Logged sleep averages 7 hours or more, supporting recovery and training consistency.",
    });
  }

  return explanations;
}

function escapeCsvCell(value: string | number | null): string {
  if (value == null) return "";
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return safe.includes(",") || safe.includes('"') || safe.includes("\n")
    ? `"${safe.replaceAll('"', '""')}"`
    : safe;
}

export function buildReportCsv(
  daily: DailyAnalyticsPoint[],
  unitSystem: UnitSystem,
): string {
  const weightHeader = unitSystem === "metric" ? "weight_kg" : "weight_lbs";
  const headers = [
    "date",
    weightHeader,
    "calories_kcal",
    "protein_g",
    "carbs_g",
    "fat_g",
    "water_ml",
    "sleep_hours",
    "completed_workouts",
    "workout_minutes",
    "exercises_completed",
    "active_day",
  ];
  const rows = daily.map((d) => [
    escapeCsvCell(d.date),
    escapeCsvCell(
      d.weightKg != null ? convertWeightValue(d.weightKg, unitSystem) : null,
    ),
    escapeCsvCell(d.calories),
    escapeCsvCell(d.proteinG),
    escapeCsvCell(d.carbsG),
    escapeCsvCell(d.fatG),
    escapeCsvCell(d.waterMl),
    escapeCsvCell(d.sleepHours),
    escapeCsvCell(d.completedWorkouts),
    escapeCsvCell(d.workoutMinutes),
    escapeCsvCell(d.exercisesCompleted),
    escapeCsvCell(d.isActiveDay ? "yes" : "no"),
  ]);
  return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
}
