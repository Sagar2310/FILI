import { requireSessionClient } from "@/lib/supabase/client";
import {
  getPreviousPeriodBounds,
  shiftIsoDate,
  type AnalyticsRawDataset,
} from "@/lib/analytics/metrics";

async function requireAuth() {
  return requireSessionClient("Sign in required to load progress analytics.");
}

export const analyticsService = {
  /**
   * Loads strictly authenticated user records for:
   * - Current window [startDate, endDate]
   * - Prior equal-length comparison window [prevStartDate, prevEndDate]
   * - Extended 180-day window for monthly consistency charts & personal milestones
   */
  async loadDataset(
    startDate: string,
    endDate: string,
  ): Promise<AnalyticsRawDataset> {
    const { client, user } = await requireAuth();
    const { prevStartDate, prevEndDate } = getPreviousPeriodBounds(
      startDate,
      endDate,
    );
    const historyStart = shiftIsoDate(endDate, -180);
    const queryStart = prevStartDate < historyStart ? prevStartDate : historyStart;

    const [
      profileRes,
      targetsRes,
      mealsRes,
      waterRes,
      weightsRes,
      workoutsRes,
      sleepRes,
      completionsRes,
    ] = await Promise.all([
      client.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      client.from("daily_targets").select("*").eq("user_id", user.id).maybeSingle(),
      client
        .from("meal_logs")
        .select("*")
        .eq("user_id", user.id)
        .gte("logged_date", queryStart)
        .lte("logged_date", endDate)
        .order("logged_date", { ascending: true })
        .limit(1500),
      client
        .from("water_logs")
        .select("*")
        .eq("user_id", user.id)
        .gte("logged_date", queryStart)
        .lte("logged_date", endDate)
        .order("logged_date", { ascending: true })
        .limit(1500),
      client
        .from("weight_logs")
        .select("*")
        .eq("user_id", user.id)
        .gte("logged_date", queryStart)
        .lte("logged_date", endDate)
        .order("logged_date", { ascending: true })
        .limit(500),
      client
        .from("workout_sessions")
        .select("*")
        .eq("user_id", user.id)
        .gte("session_date", queryStart)
        .lte("session_date", endDate)
        .order("session_date", { ascending: true })
        .limit(500),
      client
        .from("sleep_logs")
        .select("*")
        .eq("user_id", user.id)
        .gte("logged_date", queryStart)
        .lte("logged_date", endDate)
        .order("logged_date", { ascending: true })
        .limit(500),
      client
        .from("exercise_completions")
        .select("id, completed_date")
        .eq("user_id", user.id)
        .gte("completed_date", prevStartDate)
        .lte("completed_date", endDate)
        .limit(1500),
    ]);

    if (
      profileRes.error ||
      targetsRes.error ||
      mealsRes.error ||
      waterRes.error ||
      weightsRes.error ||
      workoutsRes.error
    ) {
      throw new Error(
        "Unable to load analytics records. Ensure Supabase migrations 0001–0006 have been applied.",
      );
    }

    const allMeals = mealsRes.data ?? [];
    const allWater = waterRes.data ?? [];
    const allWeights = weightsRes.data ?? [];
    const allWorkouts = workoutsRes.data ?? [];
    const allSleep = sleepRes.error ? [] : sleepRes.data ?? [];
    const allCompletions = completionsRes.error ? [] : completionsRes.data ?? [];

    const reportFloor = shiftIsoDate(endDate, -59);
    const detailStart = prevStartDate < reportFloor ? prevStartDate : reportFloor;

    return {
      startDate,
      endDate,
      prevStartDate,
      prevEndDate,
      profile: profileRes.data,
      targets: targetsRes.data,
      meals: allMeals.filter(
        (row) => row.logged_date >= detailStart && row.logged_date <= endDate,
      ),
      waterLogs: allWater.filter(
        (row) => row.logged_date >= detailStart && row.logged_date <= endDate,
      ),
      weightLogs: allWeights.filter(
        (row) => row.logged_date >= detailStart && row.logged_date <= endDate,
      ),
      workouts: allWorkouts.filter(
        (row) => row.session_date >= detailStart && row.session_date <= endDate,
      ),
      sleepLogs: allSleep.filter(
        (row) => row.logged_date >= detailStart && row.logged_date <= endDate,
      ),
      exerciseCompletions: allCompletions,
      historyMealsDates: Array.from(new Set(allMeals.map((row) => row.logged_date))),
      historyWaterDates: Array.from(new Set(allWater.map((row) => row.logged_date))),
      historySleepDates: Array.from(new Set(allSleep.map((row) => row.logged_date))),
      historyWorkouts: allWorkouts,
      historyWeights: allWeights,
      sleepTableAvailable: !sleepRes.error,
    };
  },
};
