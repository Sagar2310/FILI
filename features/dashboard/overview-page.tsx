import { useCallback, useEffect, useState } from "react";
import {
  Bot,
  Check,
  Droplets,
  Dumbbell,
  Flame,
  RefreshCw,
  Scale,
  TrendingUp,
  Utensils,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PreviewNotice } from "@/components/ui/preview-notice";
import {
  LogMealDialog,
  LogWaterDialog,
  LogWeightDialog,
} from "@/features/dashboard/quick-log-dialogs";
import { useAppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";
import {
  GOAL_LABELS,
  formatWeight,
} from "@/lib/onboarding/validation";
import {
  SAMPLE_MEALS,
  SAMPLE_NUTRITION_TARGETS,
  SAMPLE_PROGRESS_WEIGHT_SLEEP,
  SAMPLE_USER_PROFILE,
  SAMPLE_WORKOUT_PLAN,
} from "@/lib/sample-data/preview-data";
import {
  accountService,
  type AccountSnapshot,
} from "@/services/account.service";
import {
  dashboardService,
  type DashboardData,
} from "@/services/dashboard.service";

function DashboardSkeleton() {
  return (
    <div className="space-y-8" aria-label="Loading dashboard">
      <div className="space-y-2">
        <div className="h-8 w-64 animate-pulse rounded-md bg-muted" />
        <div className="h-4 w-80 animate-pulse rounded-md bg-muted" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((idx) => (
          <div
            key={idx}
            className="h-32 animate-pulse rounded-2xl border border-border bg-card"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-64 animate-pulse rounded-xl border border-border bg-card lg:col-span-7" />
        <div className="h-64 animate-pulse rounded-xl border border-border bg-card lg:col-span-5" />
      </div>
    </div>
  );
}

export default function DashboardOverviewPage() {
  const { navigate } = useAppRoute();
  const { user, isConfigured } = useAuth();
  const isLive = Boolean(user && isConfigured);

  const [snapshot, setSnapshot] = useState<AccountSnapshot | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(isLive);
  const [error, setError] = useState<string | null>(null);
  const [togglingWorkout, setTogglingWorkout] = useState(false);

  // Dialog open states
  const [mealOpen, setMealOpen] = useState(false);
  const [waterOpen, setWaterOpen] = useState(false);
  const [weightOpen, setWeightOpen] = useState(false);

  // Isolated preview-only local states (never used for live signed-in users)
  const [previewMeals, setPreviewMeals] = useState(SAMPLE_MEALS);
  const [previewWaterMl, setPreviewWaterMl] = useState(2200);
  const [previewWeightKg, setPreviewWeightKg] = useState(SAMPLE_USER_PROFILE.weightKg);

  const fetchLiveDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const accountSnap = await accountService.getSnapshot();
      // Redirect users who have not finished onboarding
      if (!accountSnap.settings?.onboarding_completed) {
        navigate("/onboarding");
        return;
      }
      setSnapshot(accountSnap);
      const dashData = await dashboardService.loadDashboard();
      setData(dashData);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your dashboard right now.",
      );
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    if (!isLive) {
      setLoading(false);
      return;
    }
    void fetchLiveDashboard();
  }, [isLive, fetchLiveDashboard]);

  if (isLive && loading) {
    return <DashboardSkeleton />;
  }

  if (isLive && error) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>Unable to load dashboard</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button onClick={() => void fetchLiveDashboard()}>
            <RefreshCw />
            Try again
          </Button>
          <Button variant="outline" onClick={() => navigate("/dashboard/profile")}>
            Open profile
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Derive strictly live metrics when authenticated, OR strictly sample metrics in preview mode
  const unitSystem = isLive
    ? snapshot?.preferences?.unit_system ?? "metric"
    : "metric";

  const firstName = isLive
    ? snapshot?.profile?.full_name?.trim().split(/\s+/)[0] ||
      user?.email?.split("@")[0] ||
      "there"
    : SAMPLE_USER_PROFILE.fullName.split(" ")[0];

  const currentGoalLabel = isLive
    ? snapshot?.profile?.goal_focus
      ? GOAL_LABELS[snapshot.profile.goal_focus] ?? snapshot.profile.goal_focus
      : "Not set yet"
    : SAMPLE_USER_PROFILE.goalFocus;

  const caloriesConsumed = isLive
    ? (data?.todayMeals ?? []).reduce((sum, meal) => sum + meal.calories, 0)
    : previewMeals.reduce((sum, meal) => sum + meal.calories, 0);

  const proteinConsumed = isLive
    ? Math.round(
        (data?.todayMeals ?? []).reduce(
          (sum, meal) => sum + Number(meal.protein_g || 0),
          0,
        ) * 10,
      ) / 10
    : previewMeals.reduce((sum, meal) => sum + meal.proteinG, 0);

  const calorieTarget = isLive
    ? data?.targets?.calorie_target ?? null
    : SAMPLE_NUTRITION_TARGETS.calories;

  const proteinTarget = isLive
    ? data?.targets?.protein_target_g ?? null
    : SAMPLE_NUTRITION_TARGETS.proteinG;

  const waterConsumedMl = isLive
    ? (data?.todayWater ?? []).reduce((sum, row) => sum + row.amount_ml, 0)
    : previewWaterMl;

  const waterTargetMl = isLive
    ? data?.targets?.water_target_ml ?? null
    : Math.round(SAMPLE_NUTRITION_TARGETS.waterL * 1000);

  const waterProgressPct =
    waterTargetMl && waterTargetMl > 0
      ? Math.min(100, Math.round((waterConsumedMl / waterTargetMl) * 100))
      : null;

  const calorieProgressPct =
    calorieTarget != null && calorieTarget > 0
      ? Math.min(100, Math.round((caloriesConsumed / calorieTarget) * 100))
      : null;

  const proteinProgressPct =
    proteinTarget != null && proteinTarget > 0
      ? Math.min(100, Math.round((proteinConsumed / proteinTarget) * 100))
      : null;

  const currentWeightKg = isLive
    ? data?.recentWeights[0]?.weight_kg ?? snapshot?.profile?.weight_kg ?? null
    : previewWeightKg;

  const targetWeightKg = isLive
    ? snapshot?.profile?.target_weight_kg ?? null
    : SAMPLE_USER_PROFILE.targetWeightKg;

  const completedWeekSessions = isLive
    ? (data?.weekWorkouts ?? []).filter((w) => w.status === "completed").length
    : 4;

  const weeklyTarget = isLive
    ? data?.targets?.weekly_workout_target ?? snapshot?.profile?.weekly_days ?? null
    : SAMPLE_USER_PROFILE.weeklyDays;

  const todayWorkoutStatus = isLive
    ? data?.todayWorkout?.status ?? null
    : "scheduled";

  const activeDaysCount = isLive
    ? new Set([
        ...(data?.weekMealDates ?? []),
        ...(data?.weekWaterDates ?? []),
        ...(data?.recentSleep ?? []).map((s) => s.logged_date),
        ...(data?.weekWorkouts ?? [])
          .filter((w) => w.status === "completed")
          .map((w) => w.session_date),
      ]).size
    : 6;

  const avgSleepHours = isLive
    ? (data?.recentSleep.length ?? 0) > 0
      ? (
          (data?.recentSleep ?? []).reduce(
            (sum, row) => sum + Number(row.duration_hours || 0),
            0,
          ) / (data?.recentSleep.length ?? 1)
        ).toFixed(1)
      : null
    : "7.6";

  // Quick-action handlers
  const handleLogMeal = async (payload: {
    mealSlot: "breakfast" | "lunch" | "dinner" | "snack";
    title: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  }) => {
    if (isLive) {
      await dashboardService.logMeal(payload);
      await fetchLiveDashboard();
      return;
    }
    setPreviewMeals((prev) => [
      ...prev,
      {
        id: `preview-${Date.now()}`,
        slot: (payload.mealSlot.charAt(0).toUpperCase() +
          payload.mealSlot.slice(1)) as "Breakfast" | "Lunch" | "Dinner" | "Snack",
        name: payload.title,
        time: "Now",
        calories: payload.calories,
        proteinG: payload.proteinG,
        carbsG: payload.carbsG,
        fatG: payload.fatG,
      },
    ]);
  };

  const handleLogWater = async (amountMl: number) => {
    if (isLive) {
      await dashboardService.logWater(amountMl);
      await fetchLiveDashboard();
      return;
    }
    setPreviewWaterMl((prev) => prev + amountMl);
  };

  const handleLogWeight = async (payload: { weightKg: number; notes?: string }) => {
    if (isLive) {
      await dashboardService.logWeight(payload);
      await fetchLiveDashboard();
      return;
    }
    setPreviewWeightKg(payload.weightKg);
  };

  const handleToggleTodayWorkout = async () => {
    if (!isLive || !data?.todayWorkout) return;
    setTogglingWorkout(true);
    try {
      await dashboardService.toggleWorkoutComplete(
        data.todayWorkout.id,
        data.todayWorkout.status !== "completed",
      );
      await fetchLiveDashboard();
    } finally {
      setTogglingWorkout(false);
    }
  };

  const consistencyPct = Math.min(100, Math.round((activeDaysCount / 7) * 100));

  return (
    <div className="space-y-8">
      {/* Header / Welcome */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            Goal · {currentGoalLabel}
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-foreground md:text-4xl">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {isLive
              ? "Live overview of your daily nutrition, hydration, training, and recovery."
              : "Preview layout populated strictly from isolated sample data."}
          </p>
        </div>

        {/* 5 Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => setMealOpen(true)}>
            <Utensils />
            Log meal
          </Button>
          <Button variant="outline" size="sm" onClick={() => setWaterOpen(true)}>
            <Droplets className="text-[#38BDF8]" />
            Water
          </Button>
          <Button variant="outline" size="sm" onClick={() => setWeightOpen(true)}>
            <Scale />
            Weight
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/dashboard/workouts")}
          >
            <Dumbbell className="text-primary" />
            Workout
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/dashboard/coach")}
          >
            <Bot className="text-primary" />
            AI coach
          </Button>
        </div>
      </div>

      {!isLive && (
        <PreviewNotice description="Showing sample development preview data only. Connect Supabase and sign in to view and record real user information." />
      )}

      {/* 6 Athletic KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Card className="transition-all duration-150 hover:border-foreground/15">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Calories
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F59E0B]/12 text-[#F59E0B]">
              <Flame className="h-4 w-4" strokeWidth={1.75} />
            </span>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums text-foreground">
                {caloriesConsumed.toLocaleString()}
              </span>
              <span className="text-xs font-medium tabular-nums text-muted-foreground">
                {calorieTarget != null ? `/ ${calorieTarget.toLocaleString()} kcal` : "kcal"}
              </span>
            </div>
            {calorieProgressPct != null && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-[#F59E0B] transition-all duration-300"
                  style={{ width: `${calorieProgressPct}%` }}
                />
              </div>
            )}
            <p className="text-xs text-muted-foreground tabular-nums">
              {calorieTarget != null
                ? `${Math.max(0, calorieTarget - caloriesConsumed).toLocaleString()} kcal remaining today`
                : "No daily calorie target set yet"}
            </p>
          </CardContent>
        </Card>

        <Card className="transition-all duration-150 hover:border-foreground/15">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Protein
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <Utensils className="h-4 w-4" strokeWidth={1.75} />
            </span>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums text-foreground">
                {proteinConsumed}g
              </span>
              {proteinTarget != null && (
                <span className="text-xs font-medium tabular-nums text-muted-foreground">
                  / {proteinTarget}g
                </span>
              )}
            </div>
            {proteinProgressPct != null && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${proteinProgressPct}%` }}
                />
              </div>
            )}
            <p className="text-xs text-muted-foreground tabular-nums">
              {proteinTarget != null
                ? `${Math.max(0, Math.round((proteinTarget - proteinConsumed) * 10) / 10)}g left to target`
                : "No daily protein target set yet"}
            </p>
          </CardContent>
        </Card>

        <Card className="transition-all duration-150 hover:border-foreground/15">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Hydration
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#38BDF8]/12 text-[#38BDF8]">
              <Droplets className="h-4 w-4" strokeWidth={1.75} />
            </span>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums text-foreground">
                {(waterConsumedMl / 1000).toFixed(2)}L
              </span>
              {waterTargetMl != null && (
                <span className="text-xs font-medium tabular-nums text-muted-foreground">
                  / {(waterTargetMl / 1000).toFixed(1)}L
                </span>
              )}
            </div>
            {waterProgressPct != null && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-[#38BDF8] transition-all duration-300"
                  style={{ width: `${waterProgressPct}%` }}
                />
              </div>
            )}
            <p className="text-xs text-muted-foreground tabular-nums">
              {waterProgressPct != null
                ? `${waterProgressPct}% of daily hydration target`
                : `Logged today across ${data?.todayWater.length ?? 0} entries`}
            </p>
          </CardContent>
        </Card>

        <Card className="transition-all duration-150 hover:border-foreground/15">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Workout Status
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <Dumbbell className="h-4 w-4" strokeWidth={1.75} />
            </span>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="font-display text-2xl font-extrabold tracking-tight capitalize text-foreground">
              {todayWorkoutStatus
                ? todayWorkoutStatus.replace("_", " ")
                : "None scheduled"}
            </p>
            <p className="text-xs text-muted-foreground">
              {isLive
                ? data?.todayWorkout
                  ? data.todayWorkout.title
                  : "No workout logged for today yet"
                : `${SAMPLE_WORKOUT_PLAN[0].title} · ${SAMPLE_WORKOUT_PLAN[0].durationMin} min`}
            </p>
          </CardContent>
        </Card>

        <Card className="transition-all duration-150 hover:border-foreground/15">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Current Weight
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#38BDF8]/12 text-[#38BDF8]">
              <Scale className="h-4 w-4" strokeWidth={1.75} />
            </span>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="font-display text-3xl font-extrabold tracking-tight tabular-nums text-foreground">
              {formatWeight(currentWeightKg, unitSystem)}
            </p>
            <p className="text-xs text-muted-foreground">
              Target{" "}
              <span className="font-semibold tabular-nums text-foreground">
                {formatWeight(targetWeightKg, unitSystem)}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card className="transition-all duration-150 hover:border-foreground/15">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Consistency
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F59E0B]/12 text-[#F59E0B]">
              <TrendingUp className="h-4 w-4" strokeWidth={1.75} />
            </span>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums text-foreground">
                {activeDaysCount} / 7
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                days active
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${consistencyPct}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              {weeklyTarget != null
                ? `${completedWeekSessions} of ${weeklyTarget} target workouts completed`
                : `${completedWeekSessions} workouts completed this week`}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Today's Workout & Today's Meal Plan */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0 border-b border-border pb-4">
            <div>
              <CardTitle>Today&apos;s workout</CardTitle>
              <CardDescription>
                Session schedule and completion status
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/dashboard/workouts")}
            >
              Open planner
            </Button>
          </CardHeader>
          <CardContent className="pt-5">
            {isLive ? (
              data?.todayWorkout ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-foreground">
                        {data.todayWorkout.title}
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {data.todayWorkout.focus || "General session"}
                        {data.todayWorkout.duration_min
                          ? ` · ${data.todayWorkout.duration_min} min`
                          : ""}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={
                        data.todayWorkout.status === "completed"
                          ? "secondary"
                          : "default"
                      }
                      disabled={togglingWorkout}
                      onClick={() => void handleToggleTodayWorkout()}
                    >
                      <Check />
                      {data.todayWorkout.status === "completed"
                        ? "Completed"
                        : "Mark complete"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-border px-5 py-8 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No workout scheduled for today
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Open the workout planner to review your weekly structure or add a session.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() => navigate("/dashboard/workouts")}
                  >
                    Open workout planner
                  </Button>
                </div>
              )
            ) : (
              <div className="divide-y divide-border">
                {SAMPLE_WORKOUT_PLAN[0].exercises.slice(0, 4).map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <span className="font-medium text-foreground">{ex.name}</span>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {ex.sets} × {ex.reps} · {ex.loadKg}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0 border-b border-border pb-4">
            <div>
              <CardTitle>Today&apos;s meal plan</CardTitle>
              <CardDescription>
                Meals logged today and macronutrient totals
              </CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={() => setMealOpen(true)}>
              Log meal
            </Button>
          </CardHeader>
          <CardContent className="pt-5">
            {isLive ? (
              (data?.todayMeals.length ?? 0) === 0 ? (
                <div className="rounded-lg border border-dashed border-border px-5 py-8 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No meals logged today yet
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Use the quick action to record breakfast, lunch, dinner, or a snack.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() => setMealOpen(true)}
                  >
                    Log your first meal
                  </Button>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {data?.todayMeals.map((meal) => (
                    <li
                      key={meal.id}
                      className="flex items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {meal.title}
                        </p>
                        <p className="text-xs capitalize text-muted-foreground">
                          {meal.meal_slot} · {meal.protein_g} g protein
                        </p>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-foreground whitespace-nowrap">
                        {meal.calories} kcal
                      </span>
                    </li>
                  ))}
                </ul>
              )
            ) : (
              <ul className="divide-y divide-border">
                {previewMeals.map((meal) => (
                  <li
                    key={meal.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {meal.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {meal.slot} · {meal.proteinG} g protein
                      </p>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-foreground whitespace-nowrap">
                      {meal.calories} kcal
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Weekly Activity Summary & Recent Progress */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Weekly activity summary</CardTitle>
            <CardDescription>Rolling 7-day consistency snapshot</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border text-sm">
            <div className="flex items-center justify-between py-3">
              <span className="text-muted-foreground">Workouts completed</span>
              <span className="font-mono tabular-nums font-medium text-foreground">
                {completedWeekSessions}
                {weeklyTarget != null ? ` / ${weeklyTarget}` : ""}
              </span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-muted-foreground">Days with meal logs</span>
              <span className="font-mono tabular-nums font-medium text-foreground">
                {isLive ? data?.weekMealDates.length ?? 0 : 6} / 7
              </span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-muted-foreground">Days with water logs</span>
              <span className="font-mono tabular-nums font-medium text-foreground">
                {isLive ? data?.weekWaterDates.length ?? 0 : 7} / 7
              </span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-muted-foreground">Recent weigh-ins</span>
              <span className="font-mono tabular-nums font-medium text-foreground">
                {isLive ? data?.recentWeights.length ?? 0 : 7}
              </span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-muted-foreground">Avg sleep duration</span>
              <span className="font-mono tabular-nums font-medium text-foreground">
                {avgSleepHours ? `${avgSleepHours} hrs` : "—"}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0 border-b border-border pb-4">
            <div>
              <CardTitle>Recent progress</CardTitle>
              <CardDescription>Latest recorded weight check-ins</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/dashboard/tracker")}
              >
                Open tracker
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/dashboard/progress")}
              >
                Analytics
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {isLive ? (
              (data?.recentWeights.length ?? 0) === 0 ? (
                <div className="rounded-lg border border-dashed border-border px-5 py-8 text-center">
                  <p className="text-sm font-medium text-foreground">
                    No weight entries recorded yet
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Log your first weigh-in to begin tracking trends over time.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() => setWeightOpen(true)}
                  >
                    Record weight
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[380px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 pr-4">Weight</th>
                        <th className="py-2.5 pr-4">Sleep</th>
                        <th className="py-2.5">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data?.recentWeights.map((row) => {
                        const sleepForDate = data.recentSleep.find(
                          (s) => s.logged_date === row.logged_date,
                        );
                        return (
                          <tr key={row.id}>
                            <td className="py-3 pr-4 font-mono text-xs tabular-nums text-muted-foreground">
                              {row.logged_date}
                            </td>
                            <td className="py-3 pr-4 font-mono text-xs font-medium tabular-nums text-foreground">
                              {formatWeight(row.weight_kg, unitSystem)}
                            </td>
                            <td className="py-3 pr-4 font-mono text-xs tabular-nums text-muted-foreground">
                              {sleepForDate
                                ? `${sleepForDate.duration_hours} hrs`
                                : "—"}
                            </td>
                            <td className="py-3 text-xs text-muted-foreground">
                              {row.notes || "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[380px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                      <th className="py-2.5 pr-4">Day</th>
                      <th className="py-2.5 pr-4">Weight</th>
                      <th className="py-2.5 text-right">Sleep</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {SAMPLE_PROGRESS_WEIGHT_SLEEP.slice(0, 5).map((row) => (
                      <tr key={row.day}>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          {row.day}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs font-medium tabular-nums text-foreground">
                          {row.weightKg} kg
                        </td>
                        <td className="py-3 text-right font-mono text-xs tabular-nums text-muted-foreground">
                          {row.sleepHrs} hrs
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Action Dialogs */}
      <LogMealDialog
        open={mealOpen}
        onOpenChange={setMealOpen}
        isLive={isLive}
        onSubmit={handleLogMeal}
      />
      <LogWaterDialog
        open={waterOpen}
        onOpenChange={setWaterOpen}
        isLive={isLive}
        onSubmit={handleLogWater}
      />
      <LogWeightDialog
        open={weightOpen}
        onOpenChange={setWeightOpen}
        unitSystem={unitSystem}
        isLive={isLive}
        onSubmit={handleLogWeight}
      />
    </div>
  );
}
