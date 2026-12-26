import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  convertWeightValue,
  type DailyAnalyticsPoint,
  type MonthlyConsistencyPoint,
  type WeeklyWorkoutPoint,
} from "@/lib/analytics/metrics";
import type { UnitSystem } from "@/types/database";

const TOOLTIP_STYLE = {
  backgroundColor: "var(--popover)",
  borderColor: "var(--border)",
  borderRadius: "12px",
  fontSize: "12px",
  color: "var(--foreground)",
  boxShadow: "0 12px 28px -8px rgba(0, 0, 0, 0.35)",
} as const;

const AXIS_TICK = {
  fill: "var(--muted-foreground)",
  fontSize: 11,
} as const;

interface ChartEmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

function ChartEmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: ChartEmptyStateProps) {
  return (
    <div className="flex h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-border px-5 text-center">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>
      {actionLabel && onAction && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function WeightProgressChart({
  daily,
  targetWeightKg,
  unitSystem,
  onLogWeight,
}: {
  daily: DailyAnalyticsPoint[];
  targetWeightKg: number | null;
  unitSystem: UnitSystem;
  onLogWeight?: () => void;
}) {
  const unitLabel = unitSystem === "metric" ? "kg" : "lbs";
  const points = daily
    .filter((d) => d.weightKg != null)
    .map((d) => ({
      label: d.label,
      date: d.date,
      weight: convertWeightValue(d.weightKg!, unitSystem),
    }));

  const targetValue =
    targetWeightKg != null ? convertWeightValue(targetWeightKg, unitSystem) : null;

  const domainValues = points.map((p) => p.weight);
  if (targetValue != null) domainValues.push(targetValue);
  const minVal = domainValues.length > 0 ? Math.floor(Math.min(...domainValues) - 1) : 0;
  const maxVal = domainValues.length > 0 ? Math.ceil(Math.max(...domainValues) + 1) : 100;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">Weight progress</CardTitle>
          <span className="text-xs text-muted-foreground">
            Observed · {points.length} weigh-in{points.length === 1 ? "" : "s"}
            {targetValue != null ? ` · Target ${targetValue} ${unitLabel}` : ""}
          </span>
        </div>
        <CardDescription>
          Recorded weigh-ins across the selected date range ({unitLabel}).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {points.length === 0 ? (
          <ChartEmptyState
            title="No weigh-ins recorded"
            description="Record body weight in Daily Tracker to plot your real trend line."
            actionLabel={onLogWeight ? "Open tracker" : undefined}
            onAction={onLogWeight}
          />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                  minTickGap={24}
                />
                <YAxis
                  domain={[minVal, maxVal]}
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                  width={44}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value) => [`${value} ${unitLabel}`, "Weight"]}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.date ?? ""
                  }
                />
                {targetValue != null && (
                  <ReferenceLine
                    y={targetValue}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 4"
                    label={{
                      value: `Target ${targetValue}`,
                      position: "insideTopRight",
                      fill: "var(--muted-foreground)",
                      fontSize: 11,
                    }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="weight"
                  name={`Weight (${unitLabel})`}
                  stroke="#10B981"
                  fill="rgba(16, 185, 129, 0.16)"
                  strokeWidth={2.25}
                  dot={{ r: 3.5, fill: "#10B981", strokeWidth: 0 }}
                  activeDot={{ r: 5.5, fill: "#10B981" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function CalorieIntakeChart({
  daily,
  calorieTarget,
  onLogMeal,
}: {
  daily: DailyAnalyticsPoint[];
  calorieTarget: number | null;
  onLogMeal?: () => void;
}) {
  const loggedDays = daily.filter((d) => d.calories != null);
  const data = daily.map((d) => ({
    label: d.label,
    date: d.date,
    calories: d.calories,
  }));

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">Calorie intake</CardTitle>
          <span className="text-xs text-muted-foreground">
            Observed ({loggedDays.length} day{loggedDays.length === 1 ? "" : "s"})
            {calorieTarget != null
              ? ` · Est. target ${calorieTarget.toLocaleString()} kcal`
              : ""}
          </span>
        </div>
        <CardDescription>
          Daily logged calories. Blank dates have no meal logs and are excluded from averages.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loggedDays.length === 0 ? (
          <ChartEmptyState
            title="No meal logs in this window"
            description="Log meals in Daily Tracker to compare observed intake against your daily target."
            actionLabel={onLogMeal ? "Log meals" : undefined}
            onAction={onLogMeal}
          />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                  minTickGap={20}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                  width={46}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value) =>
                    value != null
                      ? [`${Number(value).toLocaleString()} kcal`, "Logged"]
                      : ["No log", "Logged"]
                  }
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.date ?? ""
                  }
                />
                {calorieTarget != null && (
                  <ReferenceLine
                    y={calorieTarget}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 4"
                  />
                )}
                <Bar
                  dataKey="calories"
                  name="Calories (kcal)"
                  fill="#F59E0B"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ProteinIntakeChart({
  daily,
  proteinTargetG,
  onLogMeal,
}: {
  daily: DailyAnalyticsPoint[];
  proteinTargetG: number | null;
  onLogMeal?: () => void;
}) {
  const loggedDays = daily.filter((d) => d.proteinG != null);
  const data = daily.map((d) => ({
    label: d.label,
    date: d.date,
    proteinG: d.proteinG,
  }));

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">Protein intake</CardTitle>
          <span className="text-xs text-muted-foreground">
            Observed ({loggedDays.length} day{loggedDays.length === 1 ? "" : "s"})
            {proteinTargetG != null ? ` · Est. target ${proteinTargetG} g` : ""}
          </span>
        </div>
        <CardDescription>
          Daily protein grams summed from recorded meal entries.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loggedDays.length === 0 ? (
          <ChartEmptyState
            title="No protein logs in this window"
            description="Record meals with protein values to monitor target adherence."
            actionLabel={onLogMeal ? "Log meals" : undefined}
            onAction={onLogMeal}
          />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                  minTickGap={20}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                  width={42}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value) =>
                    value != null ? [`${value} g`, "Protein"] : ["No log", "Protein"]
                  }
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.date ?? ""
                  }
                />
                {proteinTargetG != null && (
                  <ReferenceLine
                    y={proteinTargetG}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 4"
                  />
                )}
                <Bar
                  dataKey="proteinG"
                  name="Protein (g)"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function WeeklyWorkoutActivityChart({
  weeks,
  onOpenWorkouts,
}: {
  weeks: WeeklyWorkoutPoint[];
  onOpenWorkouts?: () => void;
}) {
  const hasAny = weeks.some((w) => w.completedSessions > 0 || w.totalMinutes > 0);
  const weeklyTarget = weeks[0]?.targetSessions ?? null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">Weekly workout activity</CardTitle>
          <span className="text-xs text-muted-foreground">
            Observed sessions
            {weeklyTarget != null ? ` · Goal ${weeklyTarget}/wk` : ""}
          </span>
        </div>
        <CardDescription>
          Completed workout sessions grouped by week (Monday–Sunday).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!hasAny ? (
          <ChartEmptyState
            title="No completed workouts recorded"
            description="Complete sessions in Workouts or Daily Tracker to chart weekly activity."
            actionLabel={onOpenWorkouts ? "Open workouts" : undefined}
            onAction={onOpenWorkouts}
          />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeks} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="weekLabel"
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                  width={36}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, name) => {
                    if (name === "completedSessions") {
                      return [`${value} session(s)`, "Completed"];
                    }
                    return [String(value), String(name)];
                  }}
                  labelFormatter={(label, payload) => {
                    const mins = payload?.[0]?.payload?.totalMinutes ?? 0;
                    return `Week of ${label} · ${mins} min total`;
                  }}
                />
                {weeklyTarget != null && (
                  <ReferenceLine
                    y={weeklyTarget}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 4"
                  />
                )}
                <Bar
                  dataKey="completedSessions"
                  name="completedSessions"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function MonthlyConsistencyChart({
  months,
}: {
  months: MonthlyConsistencyPoint[];
}) {
  const hasAny = months.some((m) => m.activeDays > 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">Monthly consistency</CardTitle>
          <span className="text-xs text-muted-foreground">
            Observed % of days with any log
          </span>
        </div>
        <CardDescription>
          Share of calendar days with at least one meal, water, sleep, weigh-in, or completed workout.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!hasAny ? (
          <ChartEmptyState
            title="No monthly history yet"
            description="As you log entries across days and months, your observed consistency rate will appear here."
          />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="monthLabel"
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                />
                <YAxis
                  domain={[0, 100]}
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                  tickFormatter={(v) => `${v}%`}
                  width={44}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, _name, item) => {
                    const row = item.payload as MonthlyConsistencyPoint;
                    return [
                      `${value}% (${row.activeDays}/${row.daysInWindow} days)`,
                      "Active consistency",
                    ];
                  }}
                />
                <Bar
                  dataKey="consistencyPct"
                  name="Consistency (%)"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function WaterIntakeChart({
  daily,
  waterTargetMl,
}: {
  daily: DailyAnalyticsPoint[];
  waterTargetMl: number | null;
}) {
  const loggedDays = daily.filter((d) => d.waterMl != null);
  const data = daily.map((d) => ({
    label: d.label,
    date: d.date,
    liters: d.waterMl != null ? Math.round((d.waterMl / 1000) * 100) / 100 : null,
  }));
  const targetLiters =
    waterTargetMl != null ? Math.round((waterTargetMl / 1000) * 100) / 100 : null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">Water intake</CardTitle>
          <span className="text-xs text-muted-foreground">
            Observed ({loggedDays.length} day{loggedDays.length === 1 ? "" : "s"})
            {targetLiters != null ? ` · Target ${targetLiters} L` : ""}
          </span>
        </div>
        <CardDescription>Daily logged hydration in liters (L).</CardDescription>
      </CardHeader>
      <CardContent>
        {loggedDays.length === 0 ? (
          <ChartEmptyState
            title="No water logs in this window"
            description="Add water entries in Daily Tracker to monitor daily hydration."
          />
        ) : (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                  minTickGap={20}
                />
                <YAxis tickLine={false} axisLine={false} tick={AXIS_TICK} width={38} />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value) =>
                    value != null ? [`${value} L`, "Water"] : ["No log", "Water"]
                  }
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.date ?? ""}
                />
                {targetLiters != null && (
                  <ReferenceLine
                    y={targetLiters}
                    stroke="var(--muted-foreground)"
                    strokeDasharray="4 4"
                  />
                )}
                <Bar
                  dataKey="liters"
                  name="Water (L)"
                  fill="#38BDF8"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function SleepDurationChart({
  daily,
  sleepTableAvailable,
}: {
  daily: DailyAnalyticsPoint[];
  sleepTableAvailable: boolean;
}) {
  const loggedDays = daily.filter((d) => d.sleepHours != null);
  const data = daily.map((d) => ({
    label: d.label,
    date: d.date,
    sleepHours: d.sleepHours,
  }));

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">Sleep duration</CardTitle>
          <span className="text-xs text-muted-foreground">
            Observed ({loggedDays.length} night{loggedDays.length === 1 ? "" : "s"}) · 7h reference
          </span>
        </div>
        <CardDescription>Manually logged nightly sleep duration (hours).</CardDescription>
      </CardHeader>
      <CardContent>
        {!sleepTableAvailable ? (
          <ChartEmptyState
            title="Sleep tracking table unavailable"
            description="Apply supabase/migrations/0006_sleep_tracker.sql to enable sleep duration charts."
          />
        ) : loggedDays.length === 0 ? (
          <ChartEmptyState
            title="No sleep entries in this window"
            description="Log sleep duration in Daily Tracker to review recovery trends."
          />
        ) : (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                  minTickGap={20}
                />
                <YAxis
                  domain={[0, 12]}
                  tickLine={false}
                  axisLine={false}
                  tick={AXIS_TICK}
                  width={36}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value) =>
                    value != null ? [`${value} hrs`, "Sleep"] : ["No log", "Sleep"]
                  }
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.date ?? ""}
                />
                <ReferenceLine
                  y={7}
                  stroke="var(--muted-foreground)"
                  strokeDasharray="4 4"
                />
                <Bar
                  dataKey="sleepHours"
                  name="Sleep (hrs)"
                  fill="#38BDF8"
                  fillOpacity={0.8}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
