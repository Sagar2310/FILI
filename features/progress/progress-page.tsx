import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PreviewNotice } from "@/components/ui/preview-notice";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buildPreviewAnalyticsDataset } from "@/features/progress/preview-analytics";
import {
  CalorieIntakeChart,
  MonthlyConsistencyChart,
  ProteinIntakeChart,
  SleepDurationChart,
  WaterIntakeChart,
  WeeklyWorkoutActivityChart,
  WeightProgressChart,
} from "@/features/progress/progress-charts";
import {
  GoalCompletionSection,
  MonthlyBreakdownTable,
  PeriodComparisonReport,
  PersonalMilestonesSection,
  TrendExplanationsCard,
} from "@/features/progress/progress-reports";
import { useAppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";
import {
  buildDailySeries,
  buildGoalIndicators,
  buildMonthlyConsistencySeries,
  buildPersonalMilestones,
  buildReportCsv,
  buildTrendExplanations,
  buildWeeklyWorkoutSeries,
  convertWeightValue,
  daysBetweenInclusive,
  formatDelta,
  formatShortDate,
  getLocalIsoDate,
  getPresetBounds,
  shiftIsoDate,
  summarizePeriod,
  type AnalyticsPreset,
  type AnalyticsRawDataset,
} from "@/lib/analytics/metrics";
import { accountService } from "@/services/account.service";
import { analyticsService } from "@/services/analytics.service";
import type { UnitSystem } from "@/types/database";

const PRESETS: Array<{ id: Exclude<AnalyticsPreset, "custom">; label: string }> = [
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
];

function AnalyticsSkeleton() {
  return (
    <div className="space-y-8" aria-label="Loading analytics">
      <div className="space-y-2">
        <div className="h-8 w-64 animate-pulse rounded-md bg-muted" />
        <div className="h-4 w-96 animate-pulse rounded-md bg-muted" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-xl border border-border bg-card"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-[340px] animate-pulse rounded-xl border border-border bg-card" />
        <div className="h-[340px] animate-pulse rounded-xl border border-border bg-card" />
      </div>
    </div>
  );
}

export default function ProgressPage() {
  const { navigate } = useAppRoute();
  const { user, isConfigured } = useAuth();
  const isLive = Boolean(user && isConfigured);

  const todayIso = useMemo(() => getLocalIsoDate(), []);
  const [preset, setPreset] = useState<AnalyticsPreset>("30d");
  const [startDate, setStartDate] = useState<string>(
    () => getPresetBounds("30d", todayIso).startDate,
  );
  const [endDate, setEndDate] = useState<string>(todayIso);
  const [customError, setCustomError] = useState<string | null>(null);

  const [unitSystem, setUnitSystem] = useState<UnitSystem>("metric");
  const [dataset, setDataset] = useState<AnalyticsRawDataset>(() =>
    buildPreviewAnalyticsDataset(
      getPresetBounds("30d", todayIso).startDate,
      todayIso,
    ),
  );
  const [loading, setLoading] = useState(isLive);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    if (!isLive) {
      setDataset(buildPreviewAnalyticsDataset(startDate, endDate));
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [acct, data] = await Promise.all([
        accountService.getSnapshot().catch(() => null),
        analyticsService.loadDataset(startDate, endDate),
      ]);
      if (acct?.preferences?.unit_system) {
        setUnitSystem(acct.preferences.unit_system);
      }
      setDataset(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load progress analytics right now.",
      );
    } finally {
      setLoading(false);
    }
  }, [isLive, startDate, endDate]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handleSelectPreset = (nextPreset: Exclude<AnalyticsPreset, "custom">) => {
    setCustomError(null);
    setPreset(nextPreset);
    const bounds = getPresetBounds(nextPreset, endDate <= todayIso ? endDate : todayIso);
    setStartDate(bounds.startDate);
    setEndDate(bounds.endDate);
  };

  const handleShiftWindow = (direction: -1 | 1) => {
    const span = daysBetweenInclusive(startDate, endDate);
    let nextEnd = shiftIsoDate(endDate, direction * span);
    if (nextEnd > todayIso) {
      nextEnd = todayIso;
    }
    const nextStart = shiftIsoDate(nextEnd, -(span - 1));
    setCustomError(null);
    setStartDate(nextStart);
    setEndDate(nextEnd);
  };

  const handleCustomDateChange = (field: "start" | "end", value: string) => {
    if (!value) return;
    const candidateStart = field === "start" ? value : startDate;
    const candidateEnd = field === "end" ? value : endDate;

    if (candidateStart > candidateEnd) {
      setCustomError("Start date must be on or before end date.");
      return;
    }
    if (daysBetweenInclusive(candidateStart, candidateEnd) > 366) {
      setCustomError("Choose a date range of 366 days or fewer.");
      return;
    }
    setCustomError(null);
    setPreset("custom");
    setStartDate(candidateStart);
    setEndDate(candidateEnd);
  };

  // Derived analytics strictly computed from `dataset`
  const computed = useMemo(() => {
    const currentDaily = buildDailySeries(
      dataset.startDate,
      dataset.endDate,
      dataset.meals,
      dataset.waterLogs,
      dataset.weightLogs,
      dataset.workouts,
      dataset.sleepLogs,
      dataset.exerciseCompletions,
    );
    const prevDaily = buildDailySeries(
      dataset.prevStartDate,
      dataset.prevEndDate,
      dataset.meals,
      dataset.waterLogs,
      dataset.weightLogs,
      dataset.workouts,
      dataset.sleepLogs,
      dataset.exerciseCompletions,
    );

    const summary = summarizePeriod(
      dataset.startDate,
      dataset.endDate,
      currentDaily,
      dataset.weightLogs,
      dataset.targets,
      dataset.profile,
    );
    const previousSummary = summarizePeriod(
      dataset.prevStartDate,
      dataset.prevEndDate,
      prevDaily,
      dataset.weightLogs,
      dataset.targets,
      dataset.profile,
    );

    // Fixed 7-day report (ending on endDate) vs prior 7 days
    const wkEnd = dataset.endDate;
    const wkStart = shiftIsoDate(wkEnd, -6);
    const prevWkEnd = shiftIsoDate(wkStart, -1);
    const prevWkStart = shiftIsoDate(prevWkEnd, -6);
    const wkDaily = buildDailySeries(
      wkStart,
      wkEnd,
      dataset.meals,
      dataset.waterLogs,
      dataset.weightLogs,
      dataset.workouts,
      dataset.sleepLogs,
      dataset.exerciseCompletions,
    );
    const prevWkDaily = buildDailySeries(
      prevWkStart,
      prevWkEnd,
      dataset.meals,
      dataset.waterLogs,
      dataset.weightLogs,
      dataset.workouts,
      dataset.sleepLogs,
      dataset.exerciseCompletions,
    );
    const weeklySummary = summarizePeriod(
      wkStart,
      wkEnd,
      wkDaily,
      dataset.weightLogs,
      dataset.targets,
      dataset.profile,
    );
    const prevWeeklySummary = summarizePeriod(
      prevWkStart,
      prevWkEnd,
      prevWkDaily,
      dataset.weightLogs,
      dataset.targets,
      dataset.profile,
    );

    // Fixed 30-day report (ending on endDate) vs prior 30 days
    const moEnd = dataset.endDate;
    const moStart = shiftIsoDate(moEnd, -29);
    const prevMoEnd = shiftIsoDate(moStart, -1);
    const prevMoStart = shiftIsoDate(prevMoEnd, -29);
    const moDaily = buildDailySeries(
      moStart,
      moEnd,
      dataset.meals,
      dataset.waterLogs,
      dataset.weightLogs,
      dataset.workouts,
      dataset.sleepLogs,
      dataset.exerciseCompletions,
    );
    const prevMoDaily = buildDailySeries(
      prevMoStart,
      prevMoEnd,
      dataset.meals,
      dataset.waterLogs,
      dataset.weightLogs,
      dataset.workouts,
      dataset.sleepLogs,
      dataset.exerciseCompletions,
    );
    const monthlySummary = summarizePeriod(
      moStart,
      moEnd,
      moDaily,
      dataset.weightLogs,
      dataset.targets,
      dataset.profile,
    );
    const prevMonthlySummary = summarizePeriod(
      prevMoStart,
      prevMoEnd,
      prevMoDaily,
      dataset.weightLogs,
      dataset.targets,
      dataset.profile,
    );

    const weeklyTarget =
      dataset.targets?.weekly_workout_target ?? dataset.profile?.weekly_days ?? null;
    const weeklyWorkouts = buildWeeklyWorkoutSeries(
      dataset.startDate,
      dataset.endDate,
      dataset.workouts,
      dataset.exerciseCompletions,
      weeklyTarget,
    );
    const monthlyConsistency = buildMonthlyConsistencySeries(
      dataset.endDate,
      dataset.historyMealsDates,
      dataset.historyWaterDates,
      dataset.historySleepDates,
      dataset.historyWorkouts,
      dataset.historyWeights,
      6,
    );
    const goals = buildGoalIndicators(summary, dataset, unitSystem);
    const milestones = buildPersonalMilestones(dataset);
    const explanations = buildTrendExplanations(
      summary,
      previousSummary,
      dataset.targets,
      dataset.profile,
      unitSystem,
    );
    const weeklyExplanations = buildTrendExplanations(
      weeklySummary,
      prevWeeklySummary,
      dataset.targets,
      dataset.profile,
      unitSystem,
    );

    return {
      currentDaily,
      summary,
      previousSummary,
      wkDaily,
      weeklySummary,
      prevWeeklySummary,
      monthlySummary,
      prevMonthlySummary,
      weeklyWorkouts,
      monthlyConsistency,
      goals,
      milestones,
      explanations,
      weeklyExplanations,
    };
  }, [dataset, unitSystem]);

  const handleExportCsv = () => {
    const csv = buildReportCsv(computed.currentDaily, unitSystem);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fili-progress-${dataset.startDate}-to-${dataset.endDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (isLive && loading) {
    return <AnalyticsSkeleton />;
  }

  if (isLive && error) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>Unable to load progress analytics</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button onClick={() => void loadAnalytics()}>
            <RefreshCw />
            Try again
          </Button>
          <Button variant="outline" onClick={() => navigate("/dashboard/tracker")}>
            Open daily tracker
          </Button>
        </CardContent>
      </Card>
    );
  }

  const wtUnit = unitSystem === "metric" ? "kg" : "lbs";
  const { summary, previousSummary } = computed;
  const hasAnyRecords =
    summary.activeDays > 0 ||
    dataset.historyWeights.length > 0 ||
    dataset.historyWorkouts.length > 0;

  const weightChangeDisplay = (() => {
    if (summary.weightChangeKg == null) return null;
    const val =
      unitSystem === "metric"
        ? summary.weightChangeKg
        : Math.round((summary.weightChangeKg / 0.45359237) * 10) / 10;
    return `${val > 0 ? "+" : ""}${val.toFixed(1)} ${wtUnit}`;
  })();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Progress Analytics &amp; Reports
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isLive
              ? "Observed metrics and period comparisons calculated from your saved account records."
              : "Preview layout populated strictly with isolated sample series."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadAnalytics()}
          >
            <RefreshCw />
            Refresh
          </Button>
        </div>
      </div>

      {!isLive && (
        <PreviewNotice description="Charts and reports below display illustrative preview data because Supabase is not connected or you are signed out. Connect your account to view real records." />
      )}

      {/* Date Filter Toolbar */}
      <Card>
        <CardContent className="flex flex-col gap-4 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
              {PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectPreset(item.id)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    preset === item.id
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPreset("custom")}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  preset === "custom"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Custom
              </button>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                aria-label="Previous date window"
                onClick={() => handleShiftWindow(-1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                aria-label="Next date window"
                disabled={endDate >= todayIso}
                onClick={() => handleShiftWindow(1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              {endDate < todayIso && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => {
                    const span = daysBetweenInclusive(startDate, endDate);
                    setEndDate(todayIso);
                    setStartDate(shiftIsoDate(todayIso, -(span - 1)));
                  }}
                >
                  Latest
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {preset === "custom" ? (
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor="analytics-start">
                  Start date
                </label>
                <Input
                  id="analytics-start"
                  type="date"
                  value={startDate}
                  max={endDate}
                  onChange={(e) => handleCustomDateChange("start", e.target.value)}
                  className="h-8 w-[144px] font-mono text-xs"
                />
                <span>to</span>
                <label className="sr-only" htmlFor="analytics-end">
                  End date
                </label>
                <Input
                  id="analytics-end"
                  type="date"
                  value={endDate}
                  min={startDate}
                  max={todayIso}
                  onChange={(e) => handleCustomDateChange("end", e.target.value)}
                  className="h-8 w-[144px] font-mono text-xs"
                />
              </div>
            ) : (
              <span className="font-mono tabular-nums">
                {formatShortDate(startDate)} – {formatShortDate(endDate)} ·{" "}
                {daysBetweenInclusive(startDate, endDate)} days
              </span>
            )}
          </div>
        </CardContent>
        {customError && (
          <p className="px-6 pb-3 text-xs text-destructive">{customError}</p>
        )}
      </Card>

      {isLive && !hasAnyRecords && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <h2 className="font-display text-lg font-semibold text-foreground">
              No progress records logged in this date range
            </h2>
            <p className="max-w-md text-sm text-muted-foreground">
              FILI never fabricates progress. Log your first meal, water check-in, weigh-in, sleep entry, or workout to generate real analytics and reports.
            </p>
            <div className="mt-1 flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={() => navigate("/dashboard/tracker")}>
                Open daily tracker
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/dashboard/workouts")}
              >
                Open workouts
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 6 Observed KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Weight history</CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {summary.latestWeightKg != null
                ? `${convertWeightValue(summary.latestWeightKg, unitSystem)} ${wtUnit}`
                : "—"}
              {weightChangeDisplay && (
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {weightChangeDisplay}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Observed · {summary.weightEntriesCount} weigh-in
              {summary.weightEntriesCount === 1 ? "" : "s"} in range
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Calorie intake avg</CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {summary.avgCalories != null
                ? summary.avgCalories.toLocaleString()
                : "—"}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                {dataset.targets?.calorie_target != null
                  ? `/ ${dataset.targets.calorie_target.toLocaleString()} kcal est.`
                  : "kcal / day"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {formatDelta(summary.avgCalories, previousSummary.avgCalories, "kcal") ??
                `Observed across ${summary.caloriesLoggedDays} logged day(s)`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Protein intake avg</CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {summary.avgProteinG != null ? `${summary.avgProteinG} g` : "—"}
              {dataset.targets?.protein_target_g != null && (
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                  / {dataset.targets.protein_target_g} g est.
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {formatDelta(summary.avgProteinG, previousSummary.avgProteinG, "g", 1) ??
                `Observed across ${summary.proteinLoggedDays} logged day(s)`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Workout consistency</CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {summary.completedWorkouts}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                {summary.expectedWorkoutsInPeriod != null
                  ? `/ ${summary.expectedWorkoutsInPeriod} planned (${summary.workoutAdherencePct ?? 0}%)`
                  : "completed"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {summary.totalWorkoutMinutes} min total ·{" "}
              {formatDelta(
                summary.completedWorkouts,
                previousSummary.completedWorkouts,
                "sessions",
              ) ?? "Observed"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Water intake avg</CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {summary.avgWaterMl != null
                ? `${(summary.avgWaterMl / 1000).toFixed(2)} L`
                : "—"}
              {dataset.targets?.water_target_ml != null && (
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                  / {(dataset.targets.water_target_ml / 1000).toFixed(1)} L
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Observed across {summary.waterLoggedDays} logged day
              {summary.waterLoggedDays === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sleep duration avg</CardDescription>
            <CardTitle className="font-mono text-2xl tabular-nums">
              {summary.avgSleepHours != null ? `${summary.avgSleepHours} hrs` : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {dataset.sleepTableAvailable
                ? `Observed across ${summary.sleepLoggedDays} logged night(s)`
                : "Apply migration 0006 to track sleep"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Analytics Tabs */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="overview" className="whitespace-nowrap">
            Overview
          </TabsTrigger>
          <TabsTrigger value="weekly" className="whitespace-nowrap">
            Weekly Report
          </TabsTrigger>
          <TabsTrigger value="monthly" className="whitespace-nowrap">
            Monthly Report
          </TabsTrigger>
          <TabsTrigger value="goals" className="whitespace-nowrap">
            Goals &amp; Milestones
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <WeightProgressChart
                daily={computed.currentDaily}
                targetWeightKg={dataset.profile?.target_weight_kg ?? null}
                unitSystem={unitSystem}
                onLogWeight={() => navigate("/dashboard/tracker")}
              />
            </div>
            <div className="lg:col-span-5">
              <TrendExplanationsCard explanations={computed.explanations} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <CalorieIntakeChart
              daily={computed.currentDaily}
              calorieTarget={dataset.targets?.calorie_target ?? null}
              onLogMeal={() => navigate("/dashboard/tracker")}
            />
            <ProteinIntakeChart
              daily={computed.currentDaily}
              proteinTargetG={dataset.targets?.protein_target_g ?? null}
              onLogMeal={() => navigate("/dashboard/tracker")}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <WeeklyWorkoutActivityChart
              weeks={computed.weeklyWorkouts}
              onOpenWorkouts={() => navigate("/dashboard/workouts")}
            />
            <MonthlyConsistencyChart months={computed.monthlyConsistency} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <WaterIntakeChart
              daily={computed.currentDaily}
              waterTargetMl={dataset.targets?.water_target_ml ?? null}
            />
            <SleepDurationChart
              daily={computed.currentDaily}
              sleepTableAvailable={dataset.sleepTableAvailable}
            />
          </div>
        </TabsContent>

        <TabsContent value="weekly" className="space-y-6">
          <PeriodComparisonReport
            title="Weekly progress report"
            description="7-day observed summary ending on your selected end date."
            current={computed.weeklySummary}
            previous={computed.prevWeeklySummary}
            unitSystem={unitSystem}
          />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <CalorieIntakeChart
              daily={computed.wkDaily}
              calorieTarget={dataset.targets?.calorie_target ?? null}
              onLogMeal={() => navigate("/dashboard/tracker")}
            />
            <ProteinIntakeChart
              daily={computed.wkDaily}
              proteinTargetG={dataset.targets?.protein_target_g ?? null}
              onLogMeal={() => navigate("/dashboard/tracker")}
            />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <WaterIntakeChart
              daily={computed.wkDaily}
              waterTargetMl={dataset.targets?.water_target_ml ?? null}
            />
            <SleepDurationChart
              daily={computed.wkDaily}
              sleepTableAvailable={dataset.sleepTableAvailable}
            />
          </div>
          <TrendExplanationsCard explanations={computed.weeklyExplanations} />
        </TabsContent>

        <TabsContent value="monthly" className="space-y-6">
          <PeriodComparisonReport
            title="Monthly progress report"
            description="30-day observed summary ending on your selected end date."
            current={computed.monthlySummary}
            previous={computed.prevMonthlySummary}
            unitSystem={unitSystem}
          />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <MonthlyConsistencyChart months={computed.monthlyConsistency} />
            <WeeklyWorkoutActivityChart
              weeks={computed.weeklyWorkouts}
              onOpenWorkouts={() => navigate("/dashboard/workouts")}
            />
          </div>
          <MonthlyBreakdownTable months={computed.monthlyConsistency} />
        </TabsContent>

        <TabsContent value="goals" className="space-y-6">
          <GoalCompletionSection items={computed.goals} />
          <PersonalMilestonesSection milestones={computed.milestones} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
