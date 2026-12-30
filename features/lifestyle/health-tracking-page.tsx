import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Beef,
  CheckCircle2,
  Droplets,
  Dumbbell,
  Flame,
  Loader2,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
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
import { Label } from "@/components/ui/label";
import { FoodThumbnail } from "@/components/ui/media-thumbnail";
import { PreviewNotice } from "@/components/ui/preview-notice";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { formatWeight } from "@/lib/onboarding/validation";
import {
  accountService,
  type AccountSnapshot,
} from "@/services/account.service";
import {
  getLocalIsoDate,
  shiftIsoDate,
  trackerService,
  type MealLogRow,
  type SleepLogRow,
  type TrackerRange,
  type TrackerSnapshot,
  type WaterLogRow,
  type WeightLogRow,
  type WorkoutSessionRow,
} from "@/services/tracker.service";
import {
  EditSleepDialog,
  EditWaterDialog,
  EditWeightDialog,
  EditWorkoutDialog,
  FoodSearchMealDialog,
} from "@/features/lifestyle/tracker-dialogs";
import type { UnitSystem } from "@/types/database";
import { cn } from "@/lib/utils";

const MEAL_SLOTS: Array<{
  id: "breakfast" | "lunch" | "snack" | "dinner";
  label: string;
}> = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "snack", label: "Snack" },
  { id: "dinner", label: "Dinner" },
];

function formatTime(isoTs: string): string {
  const date = new Date(isoTs);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function computeWeightDelta(
  weights: WeightLogRow[],
  daysBack: number,
  anchorDate: string,
): number | null {
  if (weights.length < 2) return null;
  const sorted = [...weights].sort((a, b) =>
    a.logged_date.localeCompare(b.logged_date),
  );
  const latest = sorted[sorted.length - 1];
  const cutoff = shiftIsoDate(anchorDate, -daysBack);
  const candidates = sorted.filter(
    (w) => w.logged_date <= cutoff || w.id !== latest.id,
  );
  if (candidates.length === 0) return null;

  // Prefer the entry closest to (at or after) cutoff, otherwise oldest available within range
  const nearCutoff =
    sorted.find((w) => w.logged_date >= cutoff && w.id !== latest.id) ??
    sorted[0];
  if (nearCutoff.id === latest.id) return null;
  return Math.round((latest.weight_kg - nearCutoff.weight_kg) * 10) / 10;
}

function buildPreviewSnapshot(
  range: TrackerRange,
  anchorDate: string,
): TrackerSnapshot {
  const now = new Date().toISOString();
  const yesterday = shiftIsoDate(anchorDate, -1);
  const weekAgo = shiftIsoDate(anchorDate, -6);

  return {
    range,
    anchorDate,
    startDate:
      range === "daily" ? anchorDate : shiftIsoDate(anchorDate, range === "weekly" ? -6 : -29),
    endDate: anchorDate,
    targets: {
      user_id: "preview",
      calorie_target: 2100,
      protein_target_g: 130,
      carbs_target_g: 240,
      fat_target_g: 65,
      water_target_ml: 3000,
      weekly_workout_target: 4,
      created_at: now,
      updated_at: now,
    },
    meals: [
      {
        id: "pm-1",
        user_id: "preview",
        logged_date: anchorDate,
        meal_slot: "breakfast",
        title: "Oats, Toned Milk & Banana",
        calories: 405,
        protein_g: 14.1,
        carbs_g: 65.8,
        fat_g: 10.6,
        created_at: now,
      },
      {
        id: "pm-2",
        user_id: "preview",
        logged_date: anchorDate,
        meal_slot: "lunch",
        title: "2 Whole Wheat Rotis, Dal & Curd",
        calories: 460,
        protein_g: 19.9,
        carbs_g: 71.1,
        fat_g: 10.0,
        created_at: now,
      },
    ],
    waterLogs: [
      { id: "pw-1", user_id: "preview", logged_date: anchorDate, amount_ml: 500, created_at: now },
      { id: "pw-2", user_id: "preview", logged_date: anchorDate, amount_ml: 250, created_at: now },
    ],
    weightLogs: [
      { id: "pwt-1", user_id: "preview", logged_date: anchorDate, weight_kg: 72.4, notes: "Morning check-in", created_at: now },
      ...(range !== "daily"
        ? [
            { id: "pwt-2", user_id: "preview", logged_date: weekAgo, weight_kg: 72.9, notes: "Last week", created_at: now },
          ]
        : []),
    ],
    recentAllWeights: [
      { id: "pwt-1", user_id: "preview", logged_date: anchorDate, weight_kg: 72.4, notes: "Morning check-in", created_at: now },
      { id: "pwt-2", user_id: "preview", logged_date: weekAgo, weight_kg: 72.9, notes: "Last week", created_at: now },
      { id: "pwt-3", user_id: "preview", logged_date: shiftIsoDate(anchorDate, -28), weight_kg: 73.6, notes: "Last month", created_at: now },
    ],
    workouts: [
      {
        id: "pwo-1",
        user_id: "preview",
        session_date: anchorDate,
        title: "Full-Body Strength",
        focus: "Compound push, pull & squat",
        duration_min: 50,
        status: "completed",
        completed_at: now,
        created_at: now,
      },
      ...(range !== "daily"
        ? [
            {
              id: "pwo-2",
              user_id: "preview",
              session_date: yesterday,
              title: "Zone 2 Walk & Core",
              focus: "Aerobic base & mobility",
              duration_min: 35,
              status: "completed" as const,
              completed_at: now,
              created_at: now,
            },
          ]
        : []),
    ],
    exerciseHistory: [
      { id: "peh-1", completedDate: anchorDate, completedAt: now, exerciseName: "Goblet Squat", targetMuscle: "Quadriceps" },
      { id: "peh-2", completedDate: anchorDate, completedAt: now, exerciseName: "Chest-Supported Dumbbell Row", targetMuscle: "Upper Back" },
    ],
    sleepLogs: [
      { id: "ps-1", user_id: "preview", logged_date: anchorDate, duration_hours: 7.5, quality: 4, notes: "Steady rest", created_at: now, updated_at: now },
    ],
    sleepTableAvailable: true,
  };
}

export default function HealthTrackingPage() {
  const { user, isConfigured } = useAuth();
  const isLive = Boolean(user && isConfigured);

  const [range, setRange] = useState<TrackerRange>("daily");
  const [anchorDate, setAnchorDate] = useState<string>(() => getLocalIsoDate());
  const [activeTab, setActiveTab] = useState("calories");

  const [account, setAccount] = useState<AccountSnapshot | null>(null);
  const [snapshot, setSnapshot] = useState<TrackerSnapshot>(() =>
    buildPreviewSnapshot("daily", getLocalIsoDate()),
  );
  const [previewDirty, setPreviewDirty] = useState(false);
  const [loading, setLoading] = useState(isLive);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Dialog states
  const [mealDialogOpen, setMealDialogOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<MealLogRow | null>(null);
  const [waterDialogOpen, setWaterDialogOpen] = useState(false);
  const [editingWater, setEditingWater] = useState<WaterLogRow | null>(null);
  const [weightDialogOpen, setWeightDialogOpen] = useState(false);
  const [editingWeight, setEditingWeight] = useState<WeightLogRow | null>(null);
  const [workoutDialogOpen, setWorkoutDialogOpen] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<WorkoutSessionRow | null>(null);
  const [sleepDialogOpen, setSleepDialogOpen] = useState(false);
  const [editingSleep, setEditingSleep] = useState<SleepLogRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [waterTargetInput, setWaterTargetInput] = useState("3000");

  const loadData = useCallback(async () => {
    if (!isLive) {
      if (!previewDirty) {
        setSnapshot(buildPreviewSnapshot(range, anchorDate));
      } else {
        setSnapshot((prev) => ({
          ...prev,
          range,
          anchorDate,
          startDate:
            range === "daily"
              ? anchorDate
              : shiftIsoDate(anchorDate, range === "weekly" ? -6 : -29),
          endDate: anchorDate,
        }));
      }
      setLoading(false);
      setLoadError(null);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const [acct, snap] = await Promise.all([
        accountService.getSnapshot(),
        trackerService.loadSnapshot(range, anchorDate),
      ]);
      setAccount(acct);
      setSnapshot(snap);
      if (snap.targets?.water_target_ml) {
        setWaterTargetInput(String(snap.targets.water_target_ml));
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Could not load daily tracker.",
      );
    } finally {
      setLoading(false);
    }
  }, [anchorDate, isLive, previewDirty, range]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const notifySuccess = (msg: string) => {
    setActionError(null);
    setActionSuccess(msg);
    window.setTimeout(() => {
      setActionSuccess((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  const unitSystem: UnitSystem = isLive
    ? account?.preferences?.unit_system ?? "metric"
    : "metric";

  // Totals for selected range
  const totalCalories = useMemo(
    () => snapshot.meals.reduce((sum, m) => sum + m.calories, 0),
    [snapshot.meals],
  );
  const totalProtein = useMemo(
    () =>
      Math.round(
        snapshot.meals.reduce((sum, m) => sum + Number(m.protein_g || 0), 0) * 10,
      ) / 10,
    [snapshot.meals],
  );
  const totalWaterMl = useMemo(
    () => snapshot.waterLogs.reduce((sum, w) => sum + w.amount_ml, 0),
    [snapshot.waterLogs],
  );

  const dayCount = range === "daily" ? 1 : range === "weekly" ? 7 : 30;
  const calorieTarget = snapshot.targets?.calorie_target ?? null;
  const proteinTarget = snapshot.targets?.protein_target_g ?? null;
  const waterTargetMl = snapshot.targets?.water_target_ml ?? null;
  const weeklyWorkoutTarget =
    snapshot.targets?.weekly_workout_target ?? account?.profile?.weekly_days ?? null;

  const periodCalorieTarget = calorieTarget ? calorieTarget * dayCount : null;
  const periodProteinTarget = proteinTarget ? proteinTarget * dayCount : null;
  const periodWaterTarget = waterTargetMl ? waterTargetMl * dayCount : null;

  const proteinBySlot = useMemo(() => {
    return MEAL_SLOTS.map((slot) => {
      const grams =
        Math.round(
          snapshot.meals
            .filter((m) => m.meal_slot === slot.id)
            .reduce((sum, m) => sum + Number(m.protein_g || 0), 0) * 10,
        ) / 10;
      const pctOfConsumed =
        totalProtein > 0 ? Math.round((grams / totalProtein) * 100) : 0;
      return { ...slot, grams, pctOfConsumed };
    });
  }, [snapshot.meals, totalProtein]);

  const weeklyWeightDelta = useMemo(
    () => computeWeightDelta(snapshot.recentAllWeights, 7, anchorDate),
    [anchorDate, snapshot.recentAllWeights],
  );
  const monthlyWeightDelta = useMemo(
    () => computeWeightDelta(snapshot.recentAllWeights, 30, anchorDate),
    [anchorDate, snapshot.recentAllWeights],
  );

  const latestWeight = snapshot.recentAllWeights[0]?.weight_kg ?? null;

  const completedWorkouts = useMemo(
    () => snapshot.workouts.filter((w) => w.status === "completed"),
    [snapshot.workouts],
  );
  const totalTrainingMin = useMemo(
    () =>
      completedWorkouts.reduce((sum, w) => sum + Number(w.duration_min || 0), 0),
    [completedWorkouts],
  );
  const activeTrainingDays = useMemo(
    () => new Set(completedWorkouts.map((w) => w.session_date)).size,
    [completedWorkouts],
  );

  const avgSleepHours = useMemo(() => {
    if (snapshot.sleepLogs.length === 0) return null;
    const total = snapshot.sleepLogs.reduce(
      (sum, row) => sum + Number(row.duration_hours || 0),
      0,
    );
    return Math.round((total / snapshot.sleepLogs.length) * 10) / 10;
  }, [snapshot.sleepLogs]);

  // Handlers
  const handleSaveMeal = async (payload: {
    id?: string;
    logged_date: string;
    meal_slot: "breakfast" | "lunch" | "dinner" | "snack";
    title: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }) => {
    if (!isLive) {
      const now = new Date().toISOString();
      setSnapshot((prev) => {
        const meals = payload.id
          ? prev.meals.map((m) =>
              m.id === payload.id ? { ...m, ...payload } : m,
            )
          : [
              {
                id: `pm-${Date.now()}`,
                user_id: "preview",
                ...payload,
                created_at: now,
              },
              ...prev.meals,
            ];
        return { ...prev, meals };
      });
      setPreviewDirty(true);
      notifySuccess("Meal updated in preview mode.");
      return;
    }

    setSaving(true);
    try {
      if (payload.id) {
        await trackerService.updateMeal(payload.id, payload);
      } else {
        await trackerService.addMeal(payload);
      }
      await loadData();
      notifySuccess(payload.id ? "Meal entry updated." : "Meal logged.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMeal = async (id: string) => {
    if (!isLive) {
      setSnapshot((prev) => ({
        ...prev,
        meals: prev.meals.filter((m) => m.id !== id),
      }));
      return;
    }
    try {
      await trackerService.deleteMeal(id);
      await loadData();
      notifySuccess("Meal entry deleted.");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete meal.");
    }
  };

  const handleSaveWater = async (payload: {
    id?: string;
    logged_date: string;
    amount_ml: number;
  }) => {
    if (!isLive) {
      const now = new Date().toISOString();
      setSnapshot((prev) => ({
        ...prev,
        waterLogs: payload.id
          ? prev.waterLogs.map((w) =>
              w.id === payload.id
                ? { ...w, logged_date: payload.logged_date, amount_ml: payload.amount_ml }
                : w,
            )
          : [
              {
                id: `pw-${Date.now()}`,
                user_id: "preview",
                logged_date: payload.logged_date,
                amount_ml: payload.amount_ml,
                created_at: now,
              },
              ...prev.waterLogs,
            ],
      }));
      notifySuccess("Water intake updated in preview mode.");
      return;
    }

    setSaving(true);
    try {
      if (payload.id) {
        const updated = await trackerService.updateWater(
          payload.id,
          payload.logged_date,
          payload.amount_ml,
        );
        setSnapshot((prev) => ({
          ...prev,
          waterLogs: prev.waterLogs.map((w) =>
            w.id === updated.id ? updated : w,
          ),
        }));
      } else {
        const created = await trackerService.addWater(
          payload.logged_date,
          payload.amount_ml,
        );
        const withinRange =
          created.logged_date >= snapshot.startDate &&
          created.logged_date <= snapshot.endDate;
        if (withinRange) {
          setSnapshot((prev) => ({
            ...prev,
            waterLogs: [created, ...prev.waterLogs],
          }));
        }
      }
      notifySuccess(payload.id ? "Water entry updated." : "Water intake recorded.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAddWater = async (ml: number) => {
    setActionError(null);
    try {
      await handleSaveWater({ logged_date: anchorDate, amount_ml: ml });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not record water.");
    }
  };

  const handleDeleteWater = async (id: string) => {
    if (!isLive) {
      setSnapshot((prev) => ({
        ...prev,
        waterLogs: prev.waterLogs.filter((w) => w.id !== id),
      }));
      return;
    }
    try {
      await trackerService.deleteWater(id);
      setSnapshot((prev) => ({
        ...prev,
        waterLogs: prev.waterLogs.filter((w) => w.id !== id),
      }));
      notifySuccess("Water entry deleted.");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete water.");
    }
  };

  const handleSaveWaterTarget = async () => {
    setActionError(null);
    const raw = waterTargetInput.trim();
    const ml = Number(raw);
    if (!raw || !Number.isFinite(ml) || ml < 500 || ml > 10000) {
      setActionError(
        "Enter a daily hydration target between 500 ml and 10,000 ml.",
      );
      return;
    }
    const rounded = Math.round(ml);
    if (!isLive) {
      setSnapshot((prev) => ({
        ...prev,
        targets: prev.targets ? { ...prev.targets, water_target_ml: rounded } : null,
      }));
      notifySuccess("Hydration target updated in preview mode.");
      return;
    }
    setSaving(true);
    try {
      await trackerService.updateWaterTarget(rounded);
      setSnapshot((prev) => ({
        ...prev,
        targets: prev.targets
          ? { ...prev.targets, water_target_ml: rounded }
          : prev.targets,
      }));
      setWaterTargetInput(String(rounded));
      notifySuccess("Daily hydration target saved.");
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not save hydration target.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWeight = async (payload: {
    id?: string;
    logged_date: string;
    weight_kg: number;
    notes?: string;
  }) => {
    if (!isLive) {
      const now = new Date().toISOString();
      setSnapshot((prev) => {
        const exists = prev.recentAllWeights.find(
          (w) => w.id === payload.id || w.logged_date === payload.logged_date,
        );
        const updatedRow: WeightLogRow = {
          id: exists?.id ?? `pwt-${Date.now()}`,
          user_id: "preview",
          logged_date: payload.logged_date,
          weight_kg: Math.round(payload.weight_kg * 10) / 10,
          notes: payload.notes ?? null,
          created_at: now,
        };
        const restAll = prev.recentAllWeights.filter(
          (w) => w.id !== updatedRow.id && w.logged_date !== payload.logged_date,
        );
        const restScoped = prev.weightLogs.filter(
          (w) => w.id !== updatedRow.id && w.logged_date !== payload.logged_date,
        );
        return {
          ...prev,
          recentAllWeights: [updatedRow, ...restAll].sort((a, b) =>
            b.logged_date.localeCompare(a.logged_date),
          ),
          weightLogs: [updatedRow, ...restScoped].sort((a, b) =>
            b.logged_date.localeCompare(a.logged_date),
          ),
        };
      });
      notifySuccess("Weight entry updated in preview mode.");
      return;
    }

    setSaving(true);
    try {
      if (payload.id) {
        await trackerService.updateWeight(payload.id, payload);
      } else {
        await trackerService.upsertWeightForDate(payload);
      }
      await loadData();
      notifySuccess(payload.id ? "Weight entry updated." : "Weight recorded.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWeight = async (id: string) => {
    if (!isLive) {
      setSnapshot((prev) => ({
        ...prev,
        weightLogs: prev.weightLogs.filter((w) => w.id !== id),
        recentAllWeights: prev.recentAllWeights.filter((w) => w.id !== id),
      }));
      return;
    }
    try {
      await trackerService.deleteWeight(id);
      await loadData();
      notifySuccess("Weight entry deleted.");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete weight.");
    }
  };

  const handleSaveWorkout = async (payload: {
    id?: string;
    session_date: string;
    title: string;
    focus?: string;
    duration_min?: number | null;
    status: "scheduled" | "in_progress" | "completed" | "skipped";
  }) => {
    if (!isLive) {
      const now = new Date().toISOString();
      setSnapshot((prev) => ({
        ...prev,
        workouts: payload.id
          ? prev.workouts.map((w) =>
              w.id === payload.id
                ? {
                    ...w,
                    session_date: payload.session_date,
                    title: payload.title,
                    focus: payload.focus ?? null,
                    duration_min: payload.duration_min ?? null,
                    status: payload.status,
                  }
                : w,
            )
          : [
              {
                id: `pwo-${Date.now()}`,
                user_id: "preview",
                session_date: payload.session_date,
                title: payload.title,
                focus: payload.focus ?? null,
                duration_min: payload.duration_min ?? null,
                status: payload.status,
                completed_at: payload.status === "completed" ? now : null,
                created_at: now,
              },
              ...prev.workouts,
            ],
      }));
      notifySuccess("Workout session saved in preview mode.");
      return;
    }

    setSaving(true);
    try {
      if (payload.id) {
        await trackerService.updateWorkoutSession(payload.id, payload);
      } else {
        await trackerService.addWorkoutSession(payload);
      }
      await loadData();
      notifySuccess(payload.id ? "Workout updated." : "Workout logged.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWorkout = async (id: string) => {
    if (!isLive) {
      setSnapshot((prev) => ({
        ...prev,
        workouts: prev.workouts.filter((w) => w.id !== id),
      }));
      return;
    }
    try {
      await trackerService.deleteWorkoutSession(id);
      await loadData();
      notifySuccess("Workout session deleted.");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete workout.");
    }
  };

  const handleSaveSleep = async (payload: {
    logged_date: string;
    duration_hours: number;
    quality: number | null;
    notes?: string;
  }) => {
    if (!isLive) {
      const now = new Date().toISOString();
      setSnapshot((prev) => {
        const rest = prev.sleepLogs.filter(
          (s) => s.logged_date !== payload.logged_date,
        );
        return {
          ...prev,
          sleepLogs: [
            {
              id: `ps-${Date.now()}`,
              user_id: "preview",
              logged_date: payload.logged_date,
              duration_hours: payload.duration_hours,
              quality: payload.quality,
              notes: payload.notes ?? null,
              created_at: now,
              updated_at: now,
            },
            ...rest,
          ].sort((a, b) => b.logged_date.localeCompare(a.logged_date)),
        };
      });
      notifySuccess("Sleep duration updated in preview mode.");
      return;
    }

    setSaving(true);
    try {
      await trackerService.upsertSleepForDate(payload);
      await loadData();
      notifySuccess("Sleep entry saved.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSleep = async (id: string) => {
    if (!isLive) {
      setSnapshot((prev) => ({
        ...prev,
        sleepLogs: prev.sleepLogs.filter((s) => s.id !== id),
      }));
      return;
    }
    try {
      await trackerService.deleteSleep(id);
      await loadData();
      notifySuccess("Sleep entry deleted.");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete sleep log.");
    }
  };

  const rangeLabel =
    range === "daily"
      ? anchorDate
      : `${snapshot.startDate} to ${snapshot.endDate}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Daily Tracker
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track calories, protein, water, body weight, workouts, and sleep across
            daily, weekly, and monthly windows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-muted p-0.5">
            {(["daily", "weekly", "monthly"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setRange(item)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer",
                  range === item
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item}
              </button>
            ))}
          </div>

          <Input
            type="date"
            aria-label="Select tracker anchor date"
            value={anchorDate}
            onChange={(e) => setAnchorDate(e.target.value || getLocalIsoDate())}
            className="h-9 w-[155px] text-xs"
          />
        </div>
      </div>

      {!isLive && (
        <PreviewNotice description="Previewing isolated sample entries in session memory. Connect Supabase and sign in to persist, edit, and sync real records with your Dashboard." />
      )}

      {isLive && !snapshot.sleepTableAvailable && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            Apply <span className="font-mono">supabase/migrations/0006_sleep_tracker.sql</span>{" "}
            to enable persistent sleep duration tracking.
          </p>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading {range} records ({rangeLabel})...
          </CardContent>
        </Card>
      ) : loadError ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <AlertTriangle className="h-6 w-6 text-destructive" />
            <p className="max-w-md text-sm text-foreground">{loadError}</p>
            <Button variant="outline" onClick={() => void loadData()}>
              <RefreshCw />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            <Card>
              <CardHeader className="p-4 pb-1">
                <CardDescription className="text-xs">Calories</CardDescription>
                <CardTitle className="font-mono text-lg tabular-nums">
                  {totalCalories.toLocaleString()}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 text-[11px] text-muted-foreground">
                {periodCalorieTarget
                  ? `${Math.max(0, periodCalorieTarget - totalCalories).toLocaleString()} left est.`
                  : "No target set"}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="p-4 pb-1">
                <CardDescription className="text-xs">Protein</CardDescription>
                <CardTitle className="font-mono text-lg tabular-nums">
                  {totalProtein} g
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 text-[11px] text-muted-foreground">
                {periodProteinTarget
                  ? `${Math.max(0, Math.round((periodProteinTarget - totalProtein) * 10) / 10)} g left`
                  : "No target set"}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="p-4 pb-1">
                <CardDescription className="text-xs">Water</CardDescription>
                <CardTitle className="font-mono text-lg tabular-nums">
                  {(totalWaterMl / 1000).toFixed(2)} L
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 text-[11px] text-muted-foreground">
                {periodWaterTarget
                  ? `${Math.min(100, Math.round((totalWaterMl / periodWaterTarget) * 100))}% of target`
                  : `${snapshot.waterLogs.length} ${snapshot.waterLogs.length === 1 ? "entry" : "entries"}`}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="p-4 pb-1">
                <CardDescription className="text-xs">Weight</CardDescription>
                <CardTitle className="font-mono text-lg tabular-nums">
                  {formatWeight(latestWeight, unitSystem)}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 text-[11px] font-mono tabular-nums text-muted-foreground">
                {weeklyWeightDelta != null
                  ? `7d: ${weeklyWeightDelta > 0 ? "+" : ""}${weeklyWeightDelta} kg`
                  : "No 7d delta yet"}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="p-4 pb-1">
                <CardDescription className="text-xs">Workouts</CardDescription>
                <CardTitle className="font-mono text-lg tabular-nums">
                  {completedWorkouts.length}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 text-[11px] font-mono tabular-nums text-muted-foreground">
                {totalTrainingMin} min total
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="p-4 pb-1">
                <CardDescription className="text-xs">Sleep avg</CardDescription>
                <CardTitle className="font-mono text-lg tabular-nums">
                  {avgSleepHours != null ? `${avgSleepHours} h` : "—"}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 text-[11px] text-muted-foreground">
                {snapshot.sleepLogs.length} logged
              </CardContent>
            </Card>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="flex-wrap">
              <TabsTrigger value="calories">
                <Flame className="mr-1.5 h-3.5 w-3.5" />
                Calories
              </TabsTrigger>
              <TabsTrigger value="protein">
                <Beef className="mr-1.5 h-3.5 w-3.5" />
                Protein
              </TabsTrigger>
              <TabsTrigger value="water">
                <Droplets className="mr-1.5 h-3.5 w-3.5" />
                Water
              </TabsTrigger>
              <TabsTrigger value="weight">
                <Scale className="mr-1.5 h-3.5 w-3.5" />
                Weight
              </TabsTrigger>
              <TabsTrigger value="workouts">
                <Dumbbell className="mr-1.5 h-3.5 w-3.5" />
                Workouts
              </TabsTrigger>
              <TabsTrigger value="sleep">
                <Moon className="mr-1.5 h-3.5 w-3.5" />
                Sleep
              </TabsTrigger>
            </TabsList>

            <TabsContent value="calories" className="space-y-4">
              <Card>
                <CardHeader className="flex-row flex-wrap items-start justify-between gap-4 space-y-0 border-b border-border pb-4">
                  <div>
                    <CardTitle className="text-lg">Calorie &amp; Meal Log</CardTitle>
                    <CardDescription className="mt-1">
                      {rangeLabel} ·{" "}
                      <span className="font-mono tabular-nums text-foreground">
                        {totalCalories.toLocaleString()} kcal consumed
                      </span>
                      {periodCalorieTarget != null && (
                        <>
                          {" "}
                          / {periodCalorieTarget.toLocaleString()} kcal est. target
                        </>
                      )}
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingMeal(null);
                      setMealDialogOpen(true);
                    }}
                  >
                    <Plus />
                    Add food
                  </Button>
                </CardHeader>
                <CardContent className="pt-4">
                  {snapshot.meals.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
                      No meals logged in this {range} window yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                            <th className="py-2.5 pr-4">Date &amp; slot</th>
                            <th className="py-2.5 pr-4">Food / meal</th>
                            <th className="py-2.5 pr-4 text-right">kcal</th>
                            <th className="py-2.5 pr-4 text-right">P / C / F</th>
                            <th className="py-2.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {snapshot.meals.map((meal) => (
                            <tr key={meal.id}>
                              <td className="py-3 pr-4 text-xs text-muted-foreground whitespace-nowrap">
                                <span className="font-mono tabular-nums">{meal.logged_date}</span>{" "}
                                · <span className="capitalize">{meal.meal_slot}</span>
                              </td>
                              <td className="py-3 pr-4">
                                <div className="flex items-center gap-3">
                                  <FoodThumbnail foodName={meal.title} size="sm" />
                                  <span className="font-medium text-foreground">
                                    {meal.title}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-foreground">
                                {meal.calories}
                              </td>
                              <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap">
                                {meal.protein_g} / {meal.carbs_g} / {meal.fat_g} g
                              </td>
                              <td className="py-3 text-right whitespace-nowrap">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Edit ${meal.title}`}
                                  onClick={() => {
                                    setEditingMeal(meal);
                                    setMealDialogOpen(true);
                                  }}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Delete ${meal.title}`}
                                  onClick={() => void handleDeleteMeal(meal.id)}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="protein" className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Protein target ({range})</CardDescription>
                    <CardTitle className="font-mono text-2xl tabular-nums">
                      {periodProteinTarget != null ? `${periodProteinTarget} g` : "Not set"}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Protein consumed</CardDescription>
                    <CardTitle className="font-mono text-2xl tabular-nums">
                      {totalProtein} g
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Remaining protein</CardDescription>
                    <CardTitle className="font-mono text-2xl tabular-nums">
                      {periodProteinTarget != null
                        ? `${Math.max(0, Math.round((periodProteinTarget - totalProtein) * 10) / 10)} g`
                        : "—"}
                    </CardTitle>
                  </CardHeader>
                </Card>
              </div>

              <Card>
                <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
                  <div>
                    <CardTitle className="text-lg">
                      Protein contribution by meal
                    </CardTitle>
                    <CardDescription>
                      Distribution across breakfast, lunch, snack, and dinner ({rangeLabel}).
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingMeal(null);
                      setMealDialogOpen(true);
                    }}
                  >
                    <Plus />
                    Add meal
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  {proteinBySlot.map((slot) => (
                    <div key={slot.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-foreground">{slot.label}</span>
                        <span className="font-mono text-xs tabular-nums text-muted-foreground">
                          {slot.grams} g ({slot.pctOfConsumed}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-300"
                          style={{ width: `${slot.pctOfConsumed}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="water" className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-12">
                <Card className="lg:col-span-5">
                  <CardHeader>
                    <CardTitle className="text-lg">Hydration progress</CardTitle>
                    <CardDescription>{rangeLabel}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <p className="font-mono text-3xl font-bold tabular-nums text-foreground">
                        {(totalWaterMl / 1000).toFixed(2)} L
                        {periodWaterTarget != null && (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            / {(periodWaterTarget / 1000).toFixed(1)} L target
                          </span>
                        )}
                      </p>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-300"
                          style={{
                            width: `${
                              periodWaterTarget
                                ? Math.min(100, Math.round((totalWaterMl / periodWaterTarget) * 100))
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {[250, 350, 500, 750].map((ml) => (
                        <Button
                          key={ml}
                          size="sm"
                          variant="outline"
                          disabled={saving}
                          onClick={() => void handleQuickAddWater(ml)}
                        >
                          +{ml} ml
                        </Button>
                      ))}
                      <Button
                        size="sm"
                        onClick={() => {
                          setEditingWater(null);
                          setWaterDialogOpen(true);
                        }}
                      >
                        <Plus />
                        Custom
                      </Button>
                    </div>

                    <div className="flex items-end gap-2 border-t border-border pt-4">
                      <div className="flex-1 space-y-1">
                        <Label htmlFor="water-tgt" className="text-xs">
                          Daily target (ml)
                        </Label>
                        <Input
                          id="water-tgt"
                          type="number"
                          min="500"
                          max="10000"
                          step="100"
                          value={waterTargetInput}
                          onChange={(e) => setWaterTargetInput(e.target.value)}
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={saving}
                        onClick={() => void handleSaveWaterTarget()}
                      >
                        Save target
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card className="lg:col-span-7">
                  <CardHeader>
                    <CardTitle className="text-lg">Water entries</CardTitle>
                    <CardDescription>
                      Timestamps and volumes recorded in this {range} window.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {snapshot.waterLogs.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
                        No water entries logged yet.
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {snapshot.waterLogs.map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between gap-3 py-3 text-sm"
                          >
                            <div>
                              <p className="font-mono font-medium tabular-nums text-foreground">
                                {entry.amount_ml} ml
                              </p>
                              <p className="font-mono text-xs tabular-nums text-muted-foreground">
                                {entry.logged_date} · {formatTime(entry.created_at)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label="Edit water entry"
                                onClick={() => {
                                  setEditingWater(entry);
                                  setWaterDialogOpen(true);
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label="Delete water entry"
                                onClick={() => void handleDeleteWater(entry.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="weight" className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Latest recorded</CardDescription>
                    <CardTitle className="font-mono text-2xl tabular-nums">
                      {formatWeight(latestWeight, unitSystem)}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Weekly change (7d)</CardDescription>
                    <CardTitle className="font-mono text-2xl tabular-nums">
                      {weeklyWeightDelta != null
                        ? `${weeklyWeightDelta > 0 ? "+" : ""}${weeklyWeightDelta} kg`
                        : "—"}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Monthly change (30d)</CardDescription>
                    <CardTitle className="font-mono text-2xl tabular-nums">
                      {monthlyWeightDelta != null
                        ? `${monthlyWeightDelta > 0 ? "+" : ""}${monthlyWeightDelta} kg`
                        : "—"}
                    </CardTitle>
                  </CardHeader>
                </Card>
              </div>

              <Card>
                <CardHeader className="flex-row items-center justify-between gap-4 space-y-0 border-b border-border pb-4">
                  <div>
                    <CardTitle className="text-lg">Historical weigh-ins</CardTitle>
                    <CardDescription>
                      Showing entries in the selected {range} window ({rangeLabel}).
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingWeight(null);
                      setWeightDialogOpen(true);
                    }}
                  >
                    <Plus />
                    Record weight
                  </Button>
                </CardHeader>
                <CardContent className="pt-3">
                  {snapshot.weightLogs.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
                      No weigh-ins recorded in this window yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                            <th className="py-2.5 pr-4">Date</th>
                            <th className="py-2.5 pr-4">Weight</th>
                            <th className="py-2.5 pr-4">Notes</th>
                            <th className="py-2.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {snapshot.weightLogs.map((row) => (
                            <tr key={row.id}>
                              <td className="py-3 pr-4 font-mono text-xs tabular-nums text-muted-foreground">
                                {row.logged_date}
                              </td>
                              <td className="py-3 pr-4 font-mono text-xs font-medium tabular-nums text-foreground">
                                {formatWeight(row.weight_kg, unitSystem)}
                              </td>
                              <td className="py-3 pr-4 text-xs text-muted-foreground">
                                {row.notes || "—"}
                              </td>
                              <td className="py-3 text-right whitespace-nowrap">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Edit weight on ${row.logged_date}`}
                                  onClick={() => {
                                    setEditingWeight(row);
                                    setWeightDialogOpen(true);
                                  }}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Delete weight on ${row.logged_date}`}
                                  onClick={() => void handleDeleteWeight(row.id)}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="workouts" className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Completed sessions</CardDescription>
                    <CardTitle className="font-mono text-2xl tabular-nums">
                      {completedWorkouts.length}
                      {range === "weekly" && weeklyWorkoutTarget != null && (
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                          / {weeklyWorkoutTarget} target
                        </span>
                      )}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Total training duration</CardDescription>
                    <CardTitle className="font-mono text-2xl tabular-nums">
                      {totalTrainingMin} min
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Active training days</CardDescription>
                    <CardTitle className="font-mono text-2xl tabular-nums">
                      {activeTrainingDays} / {dayCount}
                    </CardTitle>
                  </CardHeader>
                </Card>
              </div>

              <div className="grid gap-4 lg:grid-cols-12">
                <Card className="lg:col-span-7">
                  <CardHeader className="flex-row items-center justify-between gap-4 space-y-0 border-b border-border pb-4">
                    <div>
                      <CardTitle className="text-lg">Recorded sessions</CardTitle>
                      <CardDescription>{rangeLabel}</CardDescription>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => {
                        setEditingWorkout(null);
                        setWorkoutDialogOpen(true);
                      }}
                    >
                      <Plus />
                      Log session
                    </Button>
                  </CardHeader>
                  <CardContent className="pt-2">
                    {snapshot.workouts.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
                        No workout sessions logged in this {range} window.
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {snapshot.workouts.map((session) => (
                          <div
                            key={session.id}
                            className="flex items-start justify-between gap-3 py-3 text-sm"
                          >
                            <div>
                              <p className="font-medium text-foreground">
                                {session.title}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                <span className="font-mono tabular-nums">
                                  {session.session_date}
                                </span>
                                {session.duration_min
                                  ? ` · ${session.duration_min} min`
                                  : ""}
                                {" · "}
                                <span className="capitalize">
                                  {session.status.replace("_", " ")}
                                </span>
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Edit ${session.title}`}
                                onClick={() => {
                                  setEditingWorkout(session);
                                  setWorkoutDialogOpen(true);
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Delete ${session.title}`}
                                onClick={() => void handleDeleteWorkout(session.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card className="lg:col-span-5">
                  <CardHeader>
                    <CardTitle className="text-lg">Exercise history</CardTitle>
                    <CardDescription>
                      Completed movements from your Workout Planner.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {snapshot.exerciseHistory.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-xs text-muted-foreground">
                        No completed exercise records in this {range} window yet.
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {snapshot.exerciseHistory.slice(0, 12).map((item) => (
                          <div key={item.id} className="py-2.5 text-xs">
                            <p className="font-medium text-foreground">
                              {item.exerciseName}
                            </p>
                            <p className="text-muted-foreground">
                              {item.targetMuscle} ·{" "}
                              <span className="font-mono tabular-nums">
                                {item.completedDate}
                              </span>
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="sleep" className="space-y-4">
              <Card>
                <CardHeader className="flex-row items-center justify-between gap-4 space-y-0 border-b border-border pb-4">
                  <div>
                    <CardTitle className="text-lg">Sleep Duration Log</CardTitle>
                    <CardDescription>
                      {rangeLabel} ·{" "}
                      {avgSleepHours != null
                        ? `Average ${avgSleepHours} hrs/night across ${snapshot.sleepLogs.length} ${snapshot.sleepLogs.length === 1 ? "entry" : "entries"}`
                        : "Manual sleep check-ins to support recovery consistency"}
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingSleep(null);
                      setSleepDialogOpen(true);
                    }}
                  >
                    <Plus />
                    Log sleep
                  </Button>
                </CardHeader>
                <CardContent className="pt-3">
                  {snapshot.sleepLogs.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
                      No sleep entries recorded in this {range} window yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                            <th className="py-2.5 pr-4">Date</th>
                            <th className="py-2.5 pr-4">Duration</th>
                            <th className="py-2.5 pr-4">Quality</th>
                            <th className="py-2.5 pr-4">Notes</th>
                            <th className="py-2.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {snapshot.sleepLogs.map((row) => (
                            <tr key={row.id}>
                              <td className="py-3 pr-4 font-mono text-xs tabular-nums text-muted-foreground">
                                {row.logged_date}
                              </td>
                              <td className="py-3 pr-4 font-mono text-xs font-medium tabular-nums text-foreground">
                                {row.duration_hours} hrs
                              </td>
                              <td className="py-3 pr-4 font-mono text-xs tabular-nums text-muted-foreground">
                                {row.quality ? `${row.quality} / 5` : "—"}
                              </td>
                              <td className="py-3 pr-4 text-xs text-muted-foreground">
                                {row.notes || "—"}
                              </td>
                              <td className="py-3 text-right whitespace-nowrap">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Edit sleep on ${row.logged_date}`}
                                  onClick={() => {
                                    setEditingSleep(row);
                                    setSleepDialogOpen(true);
                                  }}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Delete sleep on ${row.logged_date}`}
                                  onClick={() => void handleDeleteSleep(row.id)}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}

      <FoodSearchMealDialog
        open={mealDialogOpen}
        onOpenChange={setMealDialogOpen}
        defaultDate={anchorDate}
        editingMeal={editingMeal}
        existingMealsOnDate={snapshot.meals}
        saving={saving}
        onSave={handleSaveMeal}
      />

      <EditWaterDialog
        open={waterDialogOpen}
        onOpenChange={setWaterDialogOpen}
        defaultDate={anchorDate}
        editingWater={editingWater}
        saving={saving}
        onSave={handleSaveWater}
      />

      <EditWeightDialog
        open={weightDialogOpen}
        onOpenChange={setWeightDialogOpen}
        defaultDate={anchorDate}
        unitSystem={unitSystem}
        editingWeight={editingWeight}
        existingDates={snapshot.recentAllWeights.map((w) => w.logged_date)}
        saving={saving}
        onSave={handleSaveWeight}
      />

      <EditWorkoutDialog
        open={workoutDialogOpen}
        onOpenChange={setWorkoutDialogOpen}
        defaultDate={anchorDate}
        editingWorkout={editingWorkout}
        saving={saving}
        onSave={handleSaveWorkout}
      />

      <EditSleepDialog
        open={sleepDialogOpen}
        onOpenChange={setSleepDialogOpen}
        defaultDate={anchorDate}
        editingSleep={editingSleep}
        saving={saving}
        onSave={handleSaveSleep}
      />
    </div>
  );
}
