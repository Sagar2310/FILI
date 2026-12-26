import { CheckCircle2, Circle } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  convertWeightValue,
  formatDelta,
  formatShortDate,
  type GoalCompletionItem,
  type MilestoneItem,
  type MonthlyConsistencyPoint,
  type PeriodSummary,
  type TrendExplanation,
} from "@/lib/analytics/metrics";
import type { UnitSystem } from "@/types/database";

export function TrendExplanationsCard({
  explanations,
}: {
  explanations: TrendExplanation[];
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Trend explanations</CardTitle>
        <CardDescription>
          Plain-language notes separating observed records from mathematical estimates.
        </CardDescription>
      </CardHeader>
      <CardContent className="divide-y divide-border pt-0">
        {explanations.map((item) => (
          <div key={item.id} className="py-3.5 first:pt-1 last:pb-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-medium text-foreground">{item.title}</p>
              <span className="text-xs text-muted-foreground">
                {item.basis === "observed" ? "Observed data" : "Includes estimate"}
              </span>
            </div>
            <p className="mt-1 text-sm text-foreground/90">{item.summary}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {item.detail}
            </p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function PeriodComparisonReport({
  title,
  description,
  current,
  previous,
  unitSystem,
}: {
  title: string;
  description: string;
  current: PeriodSummary;
  previous: PeriodSummary;
  unitSystem: UnitSystem;
}) {
  const wtUnit = unitSystem === "metric" ? "kg" : "lbs";
  const fmtWeight = (kg: number | null) =>
    kg == null ? "—" : `${convertWeightValue(kg, unitSystem)} ${wtUnit}`;
  const fmtDeltaWt = (currKg: number | null, prevKg: number | null) => {
    if (currKg == null || prevKg == null) return "Insufficient data";
    const diff =
      convertWeightValue(currKg, unitSystem) -
      convertWeightValue(prevKg, unitSystem);
    const rounded = Math.round(diff * 10) / 10;
    return `${rounded > 0 ? "+" : ""}${rounded.toFixed(1)} ${wtUnit}`;
  };

  const rows: Array<{
    metric: string;
    currentVal: string;
    previousVal: string;
    change: string;
    sampleNote: string;
  }> = [
    {
      metric: "Active tracking days",
      currentVal: `${current.activeDays} / ${current.totalDays} (${current.consistencyPct}%)`,
      previousVal: `${previous.activeDays} / ${previous.totalDays} (${previous.consistencyPct}%)`,
      change: formatDelta(current.activeDays, previous.activeDays, "days") ?? "—",
      sampleNote: "Observed",
    },
    {
      metric: "Latest body weight",
      currentVal: fmtWeight(current.latestWeightKg),
      previousVal: fmtWeight(previous.latestWeightKg),
      change: fmtDeltaWt(current.latestWeightKg, previous.latestWeightKg),
      sampleNote: `${current.weightEntriesCount} log${current.weightEntriesCount === 1 ? "" : "s"}`,
    },
    {
      metric: "Avg daily calories",
      currentVal:
        current.avgCalories != null
          ? `${current.avgCalories.toLocaleString()} kcal`
          : "No logs",
      previousVal:
        previous.avgCalories != null
          ? `${previous.avgCalories.toLocaleString()} kcal`
          : "No logs",
      change:
        formatDelta(current.avgCalories, previous.avgCalories, "kcal") ??
        "Insufficient data",
      sampleNote: `n=${current.caloriesLoggedDays} day${current.caloriesLoggedDays === 1 ? "" : "s"}`,
    },
    {
      metric: "Avg daily protein",
      currentVal: current.avgProteinG != null ? `${current.avgProteinG} g` : "No logs",
      previousVal: previous.avgProteinG != null ? `${previous.avgProteinG} g` : "No logs",
      change:
        formatDelta(current.avgProteinG, previous.avgProteinG, "g", 1) ??
        "Insufficient data",
      sampleNote: `n=${current.proteinLoggedDays} day${current.proteinLoggedDays === 1 ? "" : "s"}`,
    },
    {
      metric: "Completed workouts",
      currentVal: `${current.completedWorkouts} (${current.totalWorkoutMinutes} min)`,
      previousVal: `${previous.completedWorkouts} (${previous.totalWorkoutMinutes} min)`,
      change:
        formatDelta(current.completedWorkouts, previous.completedWorkouts, "sessions") ??
        "—",
      sampleNote: `${current.exercisesCompleted} exercises`,
    },
    {
      metric: "Avg daily water",
      currentVal:
        current.avgWaterMl != null
          ? `${(current.avgWaterMl / 1000).toFixed(2)} L`
          : "No logs",
      previousVal:
        previous.avgWaterMl != null
          ? `${(previous.avgWaterMl / 1000).toFixed(2)} L`
          : "No logs",
      change:
        current.avgWaterMl != null && previous.avgWaterMl != null
          ? formatDelta(
              Math.round(current.avgWaterMl),
              Math.round(previous.avgWaterMl),
              "ml",
            ) ?? "—"
          : "Insufficient data",
      sampleNote: `n=${current.waterLoggedDays} day${current.waterLoggedDays === 1 ? "" : "s"}`,
    },
    {
      metric: "Avg sleep duration",
      currentVal:
        current.avgSleepHours != null ? `${current.avgSleepHours} hrs` : "No logs",
      previousVal:
        previous.avgSleepHours != null ? `${previous.avgSleepHours} hrs` : "No logs",
      change:
        formatDelta(current.avgSleepHours, previous.avgSleepHours, "hrs", 1) ??
        "Insufficient data",
      sampleNote: `n=${current.sleepLoggedDays} night${current.sleepLoggedDays === 1 ? "" : "s"}`,
    },
  ];

  return (
    <Card>
      <CardHeader className="border-b border-border pb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">{title}</CardTitle>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {formatShortDate(current.startDate)} – {formatShortDate(current.endDate)}
          </span>
        </div>
        <CardDescription>
          {description} Compared with prior window ({formatShortDate(previous.startDate)} –{" "}
          {formatShortDate(previous.endDate)}).
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                <th className="py-2.5 pr-4">Metric</th>
                <th className="py-2.5 pr-4 text-right">Current</th>
                <th className="py-2.5 pr-4 text-right">Previous</th>
                <th className="py-2.5 pr-4 text-right">Change</th>
                <th className="py-2.5 text-right">Basis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.metric} className="hover:bg-muted/30">
                  <td className="py-3 pr-4 font-medium text-foreground">{row.metric}</td>
                  <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-foreground">
                    {row.currentVal}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-muted-foreground">
                    {row.previousVal}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-foreground">
                    {row.change}
                  </td>
                  <td className="py-3 text-right font-mono text-xs tabular-nums text-muted-foreground">
                    {row.sampleNote}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function MonthlyBreakdownTable({
  months,
}: {
  months: MonthlyConsistencyPoint[];
}) {
  return (
    <Card>
      <CardHeader className="border-b border-border pb-4">
        <CardTitle className="text-base">Monthly activity breakdown</CardTitle>
        <CardDescription>
          Observed tracking coverage by calendar month across the last 6 months.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                <th className="py-2.5 pr-4">Month</th>
                <th className="py-2.5 pr-4 text-right">Active days</th>
                <th className="py-2.5 pr-4 text-right">Consistency</th>
                <th className="py-2.5 pr-4 text-right">Workouts</th>
                <th className="py-2.5 pr-4 text-right">Meal days</th>
                <th className="py-2.5 text-right">Sleep nights</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {[...months].reverse().map((m) => (
                <tr key={m.monthKey} className="hover:bg-muted/30">
                  <td className="py-3 pr-4 font-medium text-foreground">{m.monthLabel}</td>
                  <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-muted-foreground">
                    {m.activeDays} / {m.daysInWindow}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-xs font-medium tabular-nums text-foreground">
                    {m.consistencyPct}%
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-foreground">
                    {m.completedSessions}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-muted-foreground">
                    {m.mealLoggedDays}
                  </td>
                  <td className="py-3 text-right font-mono text-xs tabular-nums text-muted-foreground">
                    {m.sleepLoggedDays}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function GoalCompletionSection({
  items,
}: {
  items: GoalCompletionItem[];
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Goal completion indicators</CardTitle>
        <CardDescription>
          Measured strictly when both observed records and saved targets are present.
        </CardDescription>
      </CardHeader>
      <CardContent className="divide-y divide-border pt-0">
        {items.map((item) => (
          <div key={item.id} className="space-y-2 py-4 first:pt-1 last:pb-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-foreground">{item.label}</p>
                <p className="text-xs text-muted-foreground">
                  {item.currentText} / {item.targetText} ·{" "}
                  {item.basis === "observed" ? "Observed" : "Target is estimate"}
                </p>
              </div>
              <span className="font-mono text-xs font-medium tabular-nums text-foreground">
                {item.progressPct != null ? `${item.progressPct}%` : "—"} · {item.statusLabel}
              </span>
            </div>
            {item.progressPct != null ? (
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, item.progressPct))}%` }}
                />
              </div>
            ) : (
              <div className="h-2 w-full rounded-full bg-muted/60" />
            )}
            <p className="text-xs text-muted-foreground">{item.note}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function PersonalMilestonesSection({
  milestones,
}: {
  milestones: MilestoneItem[];
}) {
  const achievedCount = milestones.filter((m) => m.achieved).length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">Personal milestones</CardTitle>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {achievedCount} / {milestones.length} achieved
          </span>
        </div>
        <CardDescription>
          Calculated from your actual saved history (last 180 days plus active report range).
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 pt-1 md:grid-cols-2">
        {milestones.map((m) => {
          const pct = Math.min(100, Math.round((m.currentValue / m.targetValue) * 100));
          return (
            <div
              key={m.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-border p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {m.achieved ? (
                    <CheckCircle2
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    />
                  ) : (
                    <Circle
                      aria-hidden="true"
                      className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60"
                    />
                  )}
                  <div>
                    <p className="text-sm font-medium text-foreground">{m.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {m.category}
                      {m.achieved && m.achievedDate
                        ? ` · Reached ${formatShortDate(m.achievedDate)}`
                        : m.achieved
                          ? " · Achieved"
                          : ` · In progress`}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-xs tabular-nums text-foreground">
                  {m.currentValue}/{m.targetValue}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {m.description}
              </p>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
