import {
  enumerateIsoDates,
  getPreviousPeriodBounds,
  shiftIsoDate,
  type AnalyticsMealRow,
  type AnalyticsRawDataset,
  type AnalyticsSleepRow,
  type AnalyticsWaterRow,
  type AnalyticsWeightRow,
  type AnalyticsWorkoutRow,
} from "@/lib/analytics/metrics";

/**
 * Isolated UI-PREVIEW sample dataset ONLY.
 * Used exclusively when Supabase is unconfigured or user is signed out.
 * Never loaded for live authenticated accounts.
 */
export function buildPreviewAnalyticsDataset(
  startDate: string,
  endDate: string,
): AnalyticsRawDataset {
  const { prevStartDate, prevEndDate } = getPreviousPeriodBounds(
    startDate,
    endDate,
  );
  const now = new Date().toISOString();
  const historyStart = shiftIsoDate(endDate, -110);
  const fullDates = enumerateIsoDates(
    prevStartDate < historyStart ? prevStartDate : historyStart,
    endDate,
  );

  const meals: AnalyticsMealRow[] = [];
  const waterLogs: AnalyticsWaterRow[] = [];
  const weightLogs: AnalyticsWeightRow[] = [];
  const workouts: AnalyticsWorkoutRow[] = [];
  const sleepLogs: AnalyticsSleepRow[] = [];

  const total = fullDates.length;
  fullDates.forEach((date, idx) => {
    // Deterministic gentle pattern with realistic gaps (no random noise)
    const dayOfWeek = idx % 7;
    const progressRatio = total > 1 ? idx / (total - 1) : 1;

    // Skip every 6th day to show unlogged gaps clearly
    if (idx % 6 !== 4) {
      const kcal = 2050 + ((idx * 53) % 340);
      const protein = 118 + ((idx * 11) % 34);
      meals.push({
        id: `pm-${idx}`,
        user_id: "preview",
        logged_date: date,
        meal_slot: "lunch",
        title: "Sample logged day meals",
        calories: kcal,
        protein_g: protein,
        carbs_g: 225,
        fat_g: 64,
        created_at: now,
      });
    }

    if (idx % 5 !== 3) {
      waterLogs.push({
        id: `pw-${idx}`,
        user_id: "preview",
        logged_date: date,
        amount_ml: 2450 + ((idx * 175) % 900),
        created_at: now,
      });
    }

    if (idx % 3 === 0 || idx === total - 1) {
      const weightKg = Math.round((75.4 - progressRatio * 2.1 + (idx % 2) * 0.1) * 10) / 10;
      weightLogs.push({
        id: `pwt-${idx}`,
        user_id: "preview",
        logged_date: date,
        weight_kg: weightKg,
        notes: idx === total - 1 ? "Latest sample check-in" : null,
        created_at: now,
      });
    }

    if (dayOfWeek === 0 || dayOfWeek === 2 || dayOfWeek === 4 || (dayOfWeek === 5 && idx % 14 > 6)) {
      workouts.push({
        id: `pwo-${idx}`,
        user_id: "preview",
        session_date: date,
        title: dayOfWeek === 0 ? "Upper Body Strength" : dayOfWeek === 2 ? "Lower Body Power" : "Conditioning & Mobility",
        focus: "Sample training session",
        duration_min: dayOfWeek === 4 ? 40 : 55,
        status: "completed",
        completed_at: now,
        created_at: now,
      });
    }

    if (idx % 4 !== 2) {
      sleepLogs.push({
        id: `ps-${idx}`,
        user_id: "preview",
        logged_date: date,
        duration_hours: Math.round((6.6 + ((idx * 7) % 16) * 0.1) * 10) / 10,
        quality: 4,
        notes: null,
        created_at: now,
        updated_at: now,
      });
    }
  });

  return {
    startDate,
    endDate,
    prevStartDate,
    prevEndDate,
    profile: {
      id: "preview",
      email: "preview@example.com",
      full_name: "Preview Profile",
      date_of_birth: null,
      age_years: 29,
      gender: "male",
      goal_focus: "weight-loss",
      fitness_goals: ["weight-loss", "strength"],
      experience_level: "intermediate",
      height_cm: 178,
      weight_kg: 73.3,
      target_weight_kg: 71.0,
      weekly_days: 4,
      timezone: "UTC",
      created_at: now,
      updated_at: now,
    },
    targets: {
      user_id: "preview",
      calorie_target: 2200,
      protein_target_g: 135,
      carbs_target_g: 240,
      fat_target_g: 68,
      water_target_ml: 3000,
      weekly_workout_target: 4,
      created_at: now,
      updated_at: now,
    },
    meals: meals.filter((m) => m.logged_date >= prevStartDate && m.logged_date <= endDate),
    waterLogs: waterLogs.filter((w) => w.logged_date >= prevStartDate && w.logged_date <= endDate),
    weightLogs: weightLogs.filter((w) => w.logged_date >= prevStartDate && w.logged_date <= endDate),
    workouts: workouts.filter((w) => w.session_date >= prevStartDate && w.session_date <= endDate),
    sleepLogs: sleepLogs.filter((s) => s.logged_date >= prevStartDate && s.logged_date <= endDate),
    exerciseCompletions: workouts
      .filter((w) => w.session_date >= prevStartDate && w.session_date <= endDate)
      .flatMap((w, i) => [
        { id: `ec-${i}-1`, completed_date: w.session_date },
        { id: `ec-${i}-2`, completed_date: w.session_date },
        { id: `ec-${i}-3`, completed_date: w.session_date },
      ]),
    historyMealsDates: Array.from(new Set(meals.map((m) => m.logged_date))),
    historyWaterDates: Array.from(new Set(waterLogs.map((w) => w.logged_date))),
    historySleepDates: Array.from(new Set(sleepLogs.map((s) => s.logged_date))),
    historyWorkouts: workouts,
    historyWeights: weightLogs,
    sleepTableAvailable: true,
  };
}
