import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  History,
  Info,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Wind,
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
import { ExerciseThumbnail } from "@/components/ui/media-thumbnail";
import { PreviewNotice } from "@/components/ui/preview-notice";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { useProfileGender } from "@/hooks/use-profile-gender";
import { SAMPLE_WORKOUT_PLAN } from "@/lib/sample-data/preview-data";
import {
  EXERCISE_LIBRARY,
  findLibraryExerciseById,
  type ExerciseDifficulty,
  type ExerciseEquipment,
  type LibraryExercise,
} from "@/lib/workouts/exercise-library";
import type {
  GenerateWorkoutRequest,
  GeneratedWorkoutPlan,
} from "@/lib/workouts/schema";
import {
  accountService,
  type AccountSnapshot,
} from "@/services/account.service";
import {
  getTodayDayLabel,
  workoutService,
  type HydratedWorkoutDay,
  type HydratedWorkoutExercise,
  type HydratedWorkoutPlan,
  type WorkoutHistoryEntry,
} from "@/services/workout.service";
import {
  ExerciseDetailsDialog,
  GeneratePlanDialog,
  OverwriteConfirmDialog,
  ReplaceExerciseDialog,
} from "@/features/fitness/workout-dialogs";
import { cn } from "@/lib/utils";

const ALL_WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function mapGeneratedToLocalPlan(
  generated: GeneratedWorkoutPlan,
  request: GenerateWorkoutRequest,
): HydratedWorkoutPlan {
  const now = new Date().toISOString();
  const planId = `preview-plan-${Date.now()}`;
  return {
    id: planId,
    user_id: "preview",
    name: generated.name,
    goal_focus: request.goalFocus,
    experience_level: request.experienceLevel,
    days_per_week: generated.days.filter((d) => !d.isRecoveryDay).length,
    workout_environment: request.workoutEnvironment,
    summary: generated.summary,
    safety_note: generated.safetyNote,
    status: "active",
    generated_by: "ai",
    created_at: now,
    updated_at: now,
    days: generated.days.map((day) => {
      const dayId = `${planId}-day-${day.dayOrder}`;
      return {
        id: dayId,
        plan_id: planId,
        user_id: "preview",
        day_order: day.dayOrder,
        day_label: day.dayLabel,
        title: day.title,
        focus: day.focus,
        is_recovery_day: day.isRecoveryDay,
        estimated_duration_min: day.estimatedDurationMin,
        warmup_guidance: day.warmupGuidance,
        cooldown_guidance: day.cooldownGuidance,
        created_at: now,
        sessionCompletedToday: false,
        exercises: day.exercises.map((ex, idx) => ({
          id: `${dayId}-ex-${idx + 1}`,
          plan_day_id: dayId,
          user_id: "preview",
          exercise_order: idx + 1,
          exercise_id: ex.exerciseId,
          exercise_name: ex.exerciseName,
          target_muscle: ex.targetMuscle,
          secondary_muscles: ex.secondaryMuscles,
          equipment: ex.equipment,
          difficulty: ex.difficulty,
          sets: ex.sets,
          reps: ex.reps,
          rest_sec: ex.restSec,
          instructions: ex.instructions,
          selection_reason: ex.selectionReason,
          alternatives: ex.alternatives,
          created_at: now,
          completedToday: false,
        })),
      };
    }),
  };
}

function buildSampleHydratedPlan(): HydratedWorkoutPlan {
  const now = new Date().toISOString();
  const sampleByDay = new Map<string, (typeof SAMPLE_WORKOUT_PLAN)[number]>([
    ["Mon", SAMPLE_WORKOUT_PLAN[0]],
    ["Wed", SAMPLE_WORKOUT_PLAN[1]],
    ["Fri", SAMPLE_WORKOUT_PLAN[2]],
  ]);

  const matchLibrary = (name: string): LibraryExercise | undefined => {
    const normalized = name.toLowerCase();
    return EXERCISE_LIBRARY.find((ex) => {
      const lib = ex.name.toLowerCase();
      return lib.includes(normalized) || normalized.includes(lib.split(" ")[0]);
    });
  };

  return {
    id: "sample-preview-plan",
    user_id: "preview",
    name: "Balanced Strength Preview",
    goal_focus: "strength",
    experience_level: "intermediate",
    days_per_week: 3,
    workout_environment: "gym",
    summary:
      "Sample 3-day strength and conditioning template with built-in recovery days. Generate a custom AI plan to personalize around your profile.",
    safety_note:
      "General fitness guidance only. Adjust load to maintain crisp form and stop immediately if you feel sharp pain or discomfort.",
    status: "active",
    generated_by: "manual",
    created_at: now,
    updated_at: now,
    days: ALL_WEEKDAYS.map((dayLabel, idx) => {
      const sample = sampleByDay.get(dayLabel);
      const dayId = `sample-day-${dayLabel.toLowerCase()}`;

      if (!sample) {
        return {
          id: dayId,
          plan_id: "sample-preview-plan",
          user_id: "preview",
          day_order: idx + 1,
          day_label: dayLabel,
          title: dayLabel === "Sun" ? "Full Rest Day" : "Active Recovery",
          focus:
            dayLabel === "Sun"
              ? "Rest, sleep & nutrition"
              : "Light walk & joint mobility",
          is_recovery_day: true,
          estimated_duration_min: dayLabel === "Sun" ? 0 : 20,
          warmup_guidance: "Move easily at a relaxed pace; no structured warm-up required.",
          cooldown_guidance: "Gentle stretching for hips, hamstrings, and thoracic spine.",
          created_at: now,
          sessionCompletedToday: false,
          exercises: [],
        };
      }

      return {
        id: dayId,
        plan_id: "sample-preview-plan",
        user_id: "preview",
        day_order: idx + 1,
        day_label: dayLabel,
        title: sample.title,
        focus: sample.focus,
        is_recovery_day: false,
        estimated_duration_min: sample.durationMin,
        warmup_guidance:
          "5 minutes easy cardio followed by 2 submaximal warm-up sets on your first primary movement.",
        cooldown_guidance:
          "5 minutes slow breathing and gentle stretching for the primary muscle groups trained.",
        created_at: now,
        sessionCompletedToday: false,
        exercises: sample.exercises.map((ex, exIdx) => {
          const lib = matchLibrary(ex.name);
          return {
            id: ex.id,
            plan_day_id: dayId,
            user_id: "preview",
            exercise_order: exIdx + 1,
            exercise_id: lib?.id ?? ex.id,
            exercise_name: ex.name,
            target_muscle: lib?.targetMuscle ?? "Full Body",
            secondary_muscles: lib?.secondaryMuscles ?? [],
            equipment: lib?.equipment ?? "barbell",
            difficulty: lib?.difficulty ?? "intermediate",
            sets: ex.sets,
            reps: ex.reps,
            rest_sec: ex.restSec,
            instructions:
              lib?.instructions ??
              "Perform each rep with steady tempo and controlled range of motion. Stop a set if form breaks down.",
            selection_reason:
              "Included in the sample preview template to balance push, pull, lower-body strength, and aerobic recovery.",
            alternatives: lib?.alternatives ?? ["bodyweight-squat", "push-up", "band-row"],
            created_at: now,
            completedToday: ex.completed,
          };
        }),
      };
    }),
  };
}

function formatGoalLabel(value: string): string {
  return value
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function WorkoutPage() {
  const { user, isConfigured } = useAuth();
  const isLive = Boolean(user && isConfigured);

  const [mainTab, setMainTab] = useState("plan");
  const [account, setAccount] = useState<AccountSnapshot | null>(null);
  const { gender: profileGender, setGenderPreference } = useProfileGender(
    user?.id,
    isLive ? account?.profile?.gender ?? null : "male",
  );
  const [plan, setPlan] = useState<HydratedWorkoutPlan | null>(() =>
    isLive ? null : buildSampleHydratedPlan(),
  );
  const [history, setHistory] = useState<WorkoutHistoryEntry[]>([]);
  const [activeDayLabel, setActiveDayLabel] = useState<string>(() => getTodayDayLabel());
  const [loading, setLoading] = useState(isLive);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<{
    plan: GeneratedWorkoutPlan;
    request: GenerateWorkoutRequest;
  } | null>(null);
  const [overwriteOpen, setOverwriteOpen] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);

  const [detailExercise, setDetailExercise] = useState<HydratedWorkoutExercise | null>(
    null,
  );
  const [replaceTarget, setReplaceTarget] = useState<HydratedWorkoutExercise | null>(
    null,
  );
  const [replacingExercise, setReplacingExercise] = useState(false);
  const [markingDayId, setMarkingDayId] = useState<string | null>(null);
  const [togglingExerciseId, setTogglingExerciseId] = useState<string | null>(null);

  // Exercise library filters
  const [libQuery, setLibQuery] = useState("");
  const [libEquipment, setLibEquipment] = useState<"all" | ExerciseEquipment>("all");
  const [libDifficulty, setLibDifficulty] = useState<"all" | ExerciseDifficulty>("all");

  const loadLiveState = useCallback(async () => {
    if (!isLive) {
      setPlan(buildSampleHydratedPlan());
      setHistory([]);
      setAccount(null);
      setLoading(false);
      setLoadError(null);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const [snapshot, activePlan, workoutHistory] = await Promise.all([
        accountService.getSnapshot(),
        workoutService.loadActivePlan(),
        workoutService.loadWorkoutHistory(),
      ]);
      setAccount(snapshot);
      if (snapshot.profile?.gender) {
        setGenderPreference(snapshot.profile.gender);
      }
      setPlan(activePlan);
      setHistory(workoutHistory);
      if (activePlan && activePlan.days.length > 0) {
        const todayMatch = activePlan.days.find(
          (d) => d.day_label === getTodayDayLabel(),
        );
        setActiveDayLabel(todayMatch?.day_label ?? activePlan.days[0].day_label);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Could not load your workout planner right now.",
      );
    } finally {
      setLoading(false);
    }
  }, [isLive, setGenderPreference]);

  useEffect(() => {
    void loadLiveState();
  }, [loadLiveState]);

  const showTransientSuccess = (message: string) => {
    setActionError(null);
    setActionSuccess(message);
    window.setTimeout(() => {
      setActionSuccess((current) => (current === message ? null : current));
    }, 4500);
  };

  const commitDraftPlan = async (
    draft: GeneratedWorkoutPlan,
    request: GenerateWorkoutRequest,
    archiveExisting: boolean,
  ) => {
    setActionError(null);
    if (!isLive) {
      const localPlan = mapGeneratedToLocalPlan(draft, request);
      setPlan(localPlan);
      setActiveDayLabel(
        localPlan.days.find((d) => !d.is_recovery_day)?.day_label ?? "Mon",
      );
      setOverwriteOpen(false);
      setPendingDraft(null);
      showTransientSuccess(
        "Generated workout plan loaded in local preview memory (not saved to Supabase).",
      );
      return;
    }

    setSavingPlan(true);
    try {
      const saved = await workoutService.saveGeneratedPlan(
        draft,
        request,
        archiveExisting,
      );
      setPlan(saved);
      setActiveDayLabel(
        saved.days.find((d) => d.day_label === getTodayDayLabel())?.day_label ??
          saved.days[0]?.day_label ??
          "Mon",
      );
      const updatedHistory = await workoutService.loadWorkoutHistory();
      setHistory(updatedHistory);
      setOverwriteOpen(false);
      setPendingDraft(null);
      showTransientSuccess("Your new weekly workout plan has been saved.");
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Could not save your generated workout plan.",
      );
    } finally {
      setSavingPlan(false);
    }
  };

  const handlePlanGenerated = (
    draft: GeneratedWorkoutPlan,
    request: GenerateWorkoutRequest,
  ) => {
    if (plan) {
      setPendingDraft({ plan: draft, request });
      setOverwriteOpen(true);
      return;
    }
    void commitDraftPlan(draft, request, false);
  };

  const handleToggleExercise = async (
    day: HydratedWorkoutDay,
    exercise: HydratedWorkoutExercise,
  ) => {
    const nextCompleted = !exercise.completedToday;
    setActionError(null);

    const applyLocal = (completed: boolean) => {
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              days: prev.days.map((d) =>
                d.id !== day.id
                  ? d
                  : {
                      ...d,
                      exercises: d.exercises.map((ex) =>
                        ex.id === exercise.id
                          ? { ...ex, completedToday: completed }
                          : ex,
                      ),
                    },
              ),
            }
          : prev,
      );
    };

    applyLocal(nextCompleted);

    if (!isLive) {
      return;
    }

    setTogglingExerciseId(exercise.id);
    try {
      await workoutService.toggleExerciseCompletion(day.id, exercise.id, nextCompleted);
    } catch (err) {
      applyLocal(!nextCompleted);
      setActionError(
        err instanceof Error ? err.message : "Could not update exercise completion.",
      );
    } finally {
      setTogglingExerciseId(null);
    }
  };

  const handleReplaceExercise = async (
    replacement: LibraryExercise,
    reason: string,
  ) => {
    if (!replaceTarget) return;
    setActionError(null);

    const parsedSets = Number.parseInt(replacement.setsGuidance, 10);
    const nextSets =
      Number.isFinite(parsedSets) && parsedSets >= 1 ? Math.min(parsedSets, 6) : 3;

    if (!isLive) {
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              days: prev.days.map((day) => ({
                ...day,
                exercises: day.exercises.map((ex) =>
                  ex.id !== replaceTarget.id
                    ? ex
                    : {
                        ...ex,
                        exercise_id: replacement.id,
                        exercise_name: replacement.name,
                        target_muscle: replacement.targetMuscle,
                        secondary_muscles: replacement.secondaryMuscles,
                        equipment: replacement.equipment,
                        difficulty: replacement.difficulty,
                        sets: nextSets,
                        reps: replacement.repsGuidance,
                        rest_sec: replacement.restSec,
                        instructions: replacement.instructions,
                        selection_reason: reason,
                        alternatives: replacement.alternatives,
                      },
                ),
              })),
            }
          : prev,
      );
      setReplaceTarget(null);
      showTransientSuccess(`Replaced with ${replacement.name} in preview.`);
      return;
    }

    setReplacingExercise(true);
    try {
      const updated = await workoutService.replaceExercise(
        replaceTarget.id,
        replacement,
        reason,
      );
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              days: prev.days.map((day) => ({
                ...day,
                exercises: day.exercises.map((ex) =>
                  ex.id !== updated.id ? ex : { ...updated, completedToday: false },
                ),
              })),
            }
          : prev,
      );
      setReplaceTarget(null);
      showTransientSuccess(`Swapped to ${updated.exercise_name}.`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not replace exercise.",
      );
    } finally {
      setReplacingExercise(false);
    }
  };

  const handleMarkDayComplete = async (day: HydratedWorkoutDay) => {
    setActionError(null);
    if (!isLive) {
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              days: prev.days.map((d) =>
                d.id === day.id ? { ...d, sessionCompletedToday: true } : d,
              ),
            }
          : prev,
      );
      showTransientSuccess(
        `${day.title} marked complete in local preview state only.`,
      );
      return;
    }

    setMarkingDayId(day.id);
    try {
      await workoutService.markDayComplete(day);
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              days: prev.days.map((d) =>
                d.id === day.id ? { ...d, sessionCompletedToday: true } : d,
              ),
            }
          : prev,
      );
      const updatedHistory = await workoutService.loadWorkoutHistory();
      setHistory(updatedHistory);
      showTransientSuccess(`${day.title} logged as completed.`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not record completed session.",
      );
    } finally {
      setMarkingDayId(null);
    }
  };

  const filteredLibrary = useMemo(() => {
    const q = libQuery.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter((ex) => {
      if (libEquipment !== "all" && ex.equipment !== libEquipment) return false;
      if (libDifficulty !== "all" && ex.difficulty !== libDifficulty) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.targetMuscle.toLowerCase().includes(q) ||
        ex.secondaryMuscles.some((m) => m.toLowerCase().includes(q)) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [libDifficulty, libEquipment, libQuery]);

  const activeDay = useMemo(() => {
    if (!plan || plan.days.length === 0) return null;
    return (
      plan.days.find((d) => d.day_label === activeDayLabel) ?? plan.days[0]
    );
  }, [activeDayLabel, plan]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            Training Schedule
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-foreground md:text-4xl">
            Workout Planner
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Personalized weekly training schedule, structured exercise library, and
            completion tracking.
          </p>
        </div>

        <Button onClick={() => setGeneratorOpen(true)} disabled={loading}>
          {plan ? <RefreshCw /> : <Sparkles />}
          {plan ? "Regenerate AI Plan" : "Generate AI Plan"}
        </Button>
      </div>

      {!isLive && (
        <PreviewNotice description="Showing a sample template in memory. You can still draft an AI plan preview, and sign in with Supabase connected to save plans and workout history." />
      )}

      <div className="flex items-start gap-3 rounded-2xl border border-border bg-card/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
        <p>
          <span className="font-semibold text-foreground">General fitness guidance:</span>{" "}
          Plans respect your reported limitations and schedule recovery days. Stop
          immediately if you experience sharp pain, dizziness, or worsening symptoms,
          and consult a qualified clinician when unsure.
        </p>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
          <span>{actionSuccess}</span>
        </div>
      )}

      <Tabs value={mainTab} onValueChange={setMainTab}>
        <TabsList>
          <TabsTrigger value="plan">
            <Calendar className="mr-1.5 h-3.5 w-3.5" />
            Weekly Plan
          </TabsTrigger>
          <TabsTrigger value="library">
            <Dumbbell className="mr-1.5 h-3.5 w-3.5" />
            Exercise Library
          </TabsTrigger>
          <TabsTrigger value="history">
            <History className="mr-1.5 h-3.5 w-3.5" />
            History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="plan" className="space-y-6">
          {loading ? (
            <Card>
              <CardContent className="space-y-4 py-10">
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading your workout plan...
                </div>
              </CardContent>
            </Card>
          ) : loadError ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
                <AlertTriangle className="h-6 w-6 text-destructive" />
                <p className="max-w-md text-sm text-foreground">{loadError}</p>
                <Button variant="outline" onClick={() => void loadLiveState()}>
                  Retry
                </Button>
              </CardContent>
            </Card>
          ) : !plan ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    No active workout plan yet
                  </h2>
                  <p className="max-w-md text-sm text-muted-foreground">
                    Generate a personalized 7-day schedule tailored to your experience
                    level, goal, available days, equipment, and safety limitations.
                  </p>
                </div>
                <Button onClick={() => setGeneratorOpen(true)}>
                  <Sparkles />
                  Generate your first AI plan
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card className="overflow-hidden">
                <CardHeader className="gap-3 pb-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <CardTitle className="text-xl font-extrabold tracking-tight">
                      {plan.name}
                    </CardTitle>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em]">
                      <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-primary tabular-nums">
                        {plan.days_per_week} days / wk
                      </span>
                      <span className="rounded-full border border-[#F59E0B]/25 bg-[#F59E0B]/10 px-2.5 py-1 text-[#F59E0B]">
                        {formatGoalLabel(plan.goal_focus)}
                      </span>
                      <span className="rounded-full border border-border bg-muted/70 px-2.5 py-1 text-muted-foreground">
                        {formatGoalLabel(plan.experience_level)} ·{" "}
                        {formatGoalLabel(plan.workout_environment)}
                      </span>
                    </div>
                  </div>
                  <CardDescription className="max-w-3xl leading-relaxed">
                    {plan.summary}
                  </CardDescription>
                  <p className="text-xs text-muted-foreground">{plan.safety_note}</p>
                </CardHeader>
              </Card>

              {/* Mon-Sun Equal-Width Rounded Day Strip */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                {plan.days.map((day) => {
                  const selected = activeDay?.id === day.id;
                  const totalExercises = day.exercises.length;
                  const doneCount = day.exercises.filter((e) => e.completedToday).length;
                  const progressPct = day.sessionCompletedToday
                    ? 100
                    : totalExercises > 0
                      ? Math.round((doneCount / totalExercises) * 100)
                      : 0;
                  const subtitle = day.is_recovery_day ? "Recovery" : day.focus;
                  return (
                    <button
                      key={day.id}
                      type="button"
                      title={`${day.day_label} — ${subtitle}`}
                      onClick={() => setActiveDayLabel(day.day_label)}
                      className={cn(
                        "group flex w-full min-w-0 flex-col items-start overflow-hidden rounded-2xl border p-2.5 text-left transition-all duration-150 cursor-pointer",
                        selected
                          ? "border-primary bg-primary/10 text-foreground shadow-[0_0_0_1px_rgba(16,185,129,0.28)]"
                          : "border-border bg-card text-muted-foreground hover:border-foreground/20 hover:bg-muted/40 hover:text-foreground",
                      )}
                    >
                      <ExerciseThumbnail
                        exerciseName={day.is_recovery_day ? "recovery stretching" : day.title}
                        muscleGroup={day.focus}
                        gender={profileGender}
                        alt={`${day.day_label} ${subtitle}`}
                        className="mb-2.5 w-full rounded-xl"
                      />
                      <div className="flex w-full min-w-0 items-center justify-between gap-1">
                        <span
                          className={cn(
                            "whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.1em]",
                            selected ? "text-primary" : "text-foreground",
                          )}
                        >
                          {day.day_label}
                        </span>
                        {day.sessionCompletedToday && (
                          <CheckCircle2
                            className="h-3.5 w-3.5 shrink-0 text-primary"
                            strokeWidth={2}
                          />
                        )}
                      </div>
                      <span className="mt-1 block w-full truncate text-xs font-medium leading-snug text-foreground/90">
                        {subtitle}
                      </span>

                      <div className="mt-2.5 w-full space-y-1.5">
                        <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-300",
                              day.is_recovery_day ? "bg-[#38BDF8]/60" : "bg-primary",
                            )}
                            style={{
                              width: day.is_recovery_day
                                ? "100%"
                                : `${progressPct}%`,
                            }}
                          />
                        </div>
                        <span className="block w-full truncate text-[10px] font-semibold uppercase tracking-[0.06em] tabular-nums opacity-80">
                          {day.is_recovery_day
                            ? "Rest & Reset"
                            : day.sessionCompletedToday
                              ? "Completed"
                              : `${doneCount}/${totalExercises} done`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Day Card with Emerald Gradient Accent */}
              {activeDay && (
                <Card className="overflow-hidden">
                  <CardHeader className="flex-row flex-wrap items-start justify-between gap-4 space-y-0 border-b border-border bg-gradient-to-br from-primary/14 via-primary/[0.04] to-transparent pb-6 pt-6">
                    <div className="flex min-w-0 items-start gap-4">
                      <ExerciseThumbnail
                        exerciseName={
                          activeDay.is_recovery_day
                            ? "recovery stretching"
                            : activeDay.title
                        }
                        muscleGroup={activeDay.focus}
                        gender={profileGender}
                        alt={activeDay.title}
                        className="hidden w-32 rounded-xl border-primary/20 sm:block"
                      />
                      <div className="min-w-0 space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                          {activeDay.day_label} Session
                        </p>
                        <CardTitle className="text-2xl font-extrabold tracking-tight text-foreground">
                          {activeDay.title}
                        </CardTitle>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-semibold",
                              activeDay.is_recovery_day
                                ? "border-[#38BDF8]/30 bg-[#38BDF8]/12 text-[#38BDF8]"
                                : "border-primary/30 bg-primary/12 text-primary",
                            )}
                          >
                            {activeDay.focus}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/80 px-3 py-1 text-[11px] font-semibold tabular-nums text-foreground">
                            <Clock className="h-3.5 w-3.5 text-[#F59E0B]" strokeWidth={1.75} />
                            {activeDay.estimated_duration_min > 0
                              ? `${activeDay.estimated_duration_min} min`
                              : "Rest day"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {!activeDay.is_recovery_day && (
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="rounded-full border border-border bg-card/80 px-3 py-1.5 text-xs font-semibold tabular-nums text-foreground">
                          {
                            activeDay.exercises.filter((ex) => ex.completedToday)
                              .length
                          }{" "}
                          / {activeDay.exercises.length} done
                        </span>
                        <Button
                          size="sm"
                          variant={
                            activeDay.sessionCompletedToday ? "outline" : "default"
                          }
                          disabled={
                            activeDay.sessionCompletedToday ||
                            markingDayId === activeDay.id
                          }
                          onClick={() => void handleMarkDayComplete(activeDay)}
                          className={cn(
                            "rounded-full px-4",
                            activeDay.sessionCompletedToday &&
                              "border-primary/40 text-primary",
                          )}
                        >
                          {markingDayId === activeDay.id ? (
                            <Loader2 className="animate-spin" />
                          ) : (
                            <CheckCircle2 />
                          )}
                          {activeDay.sessionCompletedToday
                            ? "Day completed"
                            : "Mark day complete"}
                        </Button>
                      </div>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-6 pt-6">
                    {/* Side-by-side Icon-Accented Warm-up & Cooldown Cards */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex items-start gap-3.5 rounded-2xl border border-[#F59E0B]/20 bg-[#F59E0B]/[0.05] p-4">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B]/15 text-[#F59E0B]">
                          <Flame className="h-4 w-4" strokeWidth={1.75} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#F59E0B]">
                            Warm-up
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {activeDay.warmup_guidance}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3.5 rounded-2xl border border-[#38BDF8]/20 bg-[#38BDF8]/[0.05] p-4">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#38BDF8]/15 text-[#38BDF8]">
                          <Wind className="h-4 w-4" strokeWidth={1.75} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#38BDF8]">
                            Cooldown
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {activeDay.cooldown_guidance}
                          </p>
                        </div>
                      </div>
                    </div>

                    {activeDay.is_recovery_day || activeDay.exercises.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border px-5 py-8 text-center">
                        <p className="text-sm font-medium text-foreground">
                          Scheduled recovery day
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Prioritize sleep, hydration, and light movement to support
                          adaptation before your next training session.
                        </p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[680px] border-collapse text-left">
                          <thead>
                            <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                              <th className="w-11 py-2.5">Done</th>
                              <th className="py-2.5 pr-4">Exercise</th>
                              <th className="py-2.5 pr-4">Target muscles</th>
                              <th className="py-2.5 pr-4">Sets × Reps</th>
                              <th className="py-2.5 pr-4">Rest</th>
                              <th className="py-2.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border text-sm">
                            {activeDay.exercises.map((exercise) => (
                              <tr
                                key={exercise.id}
                                className="transition-colors hover:bg-muted/35"
                              >
                                <td className="py-3.5 pr-2">
                                  <button
                                    type="button"
                                    disabled={togglingExerciseId === exercise.id}
                                    aria-label={`Mark ${exercise.exercise_name} as ${
                                      exercise.completedToday
                                        ? "incomplete"
                                        : "complete"
                                    }`}
                                    onClick={() =>
                                      void handleToggleExercise(activeDay, exercise)
                                    }
                                    className={cn(
                                      "flex h-6 w-6 items-center justify-center rounded-md border transition-colors cursor-pointer disabled:opacity-60",
                                      exercise.completedToday
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "border-input bg-background hover:border-primary",
                                    )}
                                  >
                                    {exercise.completedToday && (
                                      <Check className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </td>
                                <td className="py-3.5 pr-4">
                                  <div className="flex items-center gap-3">
                                    <ExerciseThumbnail
                                      exerciseName={exercise.exercise_name}
                                      muscleGroup={exercise.target_muscle}
                                      gender={profileGender}
                                      className="h-10 w-16 rounded-md"
                                    />
                                    <div className="min-w-0">
                                      <button
                                        type="button"
                                        onClick={() => setDetailExercise(exercise)}
                                        className={cn(
                                          "text-left font-medium hover:text-primary transition-colors cursor-pointer",
                                          exercise.completedToday
                                            ? "text-muted-foreground line-through"
                                            : "text-foreground",
                                        )}
                                      >
                                        {exercise.exercise_name}
                                      </button>
                                      <p className="mt-0.5 text-xs text-muted-foreground">
                                        {formatGoalLabel(exercise.equipment)} ·{" "}
                                        {formatGoalLabel(exercise.difficulty)}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3.5 pr-4">
                                  <p className="text-sm text-foreground">
                                    {exercise.target_muscle}
                                  </p>
                                  {exercise.secondary_muscles.length > 0 && (
                                    <p className="text-xs text-muted-foreground">
                                      {exercise.secondary_muscles.join(", ")}
                                    </p>
                                  )}
                                </td>
                                <td className="py-3.5 pr-4 font-mono text-xs tabular-nums text-foreground">
                                  {exercise.sets} × {exercise.reps}
                                </td>
                                <td className="py-3.5 pr-4 font-mono text-xs tabular-nums text-muted-foreground">
                                  {exercise.rest_sec > 0
                                    ? `${exercise.rest_sec}s`
                                    : "—"}
                                </td>
                                <td className="py-3.5 text-right">
                                  <div className="inline-flex items-center gap-1">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      aria-label={`View details for ${exercise.exercise_name}`}
                                      onClick={() => setDetailExercise(exercise)}
                                    >
                                      <Info className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      aria-label={`Replace ${exercise.exercise_name}`}
                                      onClick={() => setReplaceTarget(exercise)}
                                    >
                                      <ArrowLeftRight className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="library" className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_170px_160px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={libQuery}
                onChange={(e) => setLibQuery(e.target.value)}
                placeholder="Search exercise name, muscle, or equipment..."
                className="pl-9"
              />
            </div>
            <select
              aria-label="Filter by equipment"
              value={libEquipment}
              onChange={(e) =>
                setLibEquipment(e.target.value as "all" | ExerciseEquipment)
              }
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All equipment</option>
              <option value="barbell">Barbell</option>
              <option value="dumbbell">Dumbbells</option>
              <option value="bodyweight">Bodyweight</option>
              <option value="machine">Machines</option>
              <option value="cable">Cables</option>
              <option value="band">Bands</option>
              <option value="cardio">Cardio</option>
            </select>
            <select
              aria-label="Filter by difficulty"
              value={libDifficulty}
              onChange={(e) =>
                setLibDifficulty(e.target.value as "all" | ExerciseDifficulty)
              }
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>

          {filteredLibrary.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No exercises match your current filters.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredLibrary.map((item) => {
                const altNames = item.alternatives
                  .map((id) => findLibraryExerciseById(id)?.name)
                  .filter((name): name is string => Boolean(name));

                return (
                  <Card key={item.id} className="overflow-hidden">
                    <ExerciseThumbnail
                      exerciseName={item.name}
                      muscleGroup={item.targetMuscle}
                      gender={profileGender}
                      className="w-full rounded-none border-x-0 border-t-0"
                    />
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-base">{item.name}</CardTitle>
                        <span className="text-xs font-medium text-muted-foreground">
                          {formatGoalLabel(item.difficulty)}
                        </span>
                      </div>
                      <CardDescription>
                        {item.targetMuscle}
                        {item.secondaryMuscles.length > 0
                          ? ` · ${item.secondaryMuscles.join(", ")}`
                          : ""}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <p className="leading-relaxed text-muted-foreground">
                        {item.instructions}
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-3 font-mono tabular-nums text-foreground">
                        <span>{formatGoalLabel(item.equipment)}</span>
                        <span>{item.setsGuidance}</span>
                        <span>{item.repsGuidance}</span>
                        <span>
                          {item.restSec > 0 ? `${item.restSec}s rest` : "Continuous"}
                        </span>
                      </div>
                      {altNames.length > 0 && (
                        <p className="text-muted-foreground">
                          <span className="font-medium text-foreground">
                            Alternatives:
                          </span>{" "}
                          {altNames.join(" · ")}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Workout History</CardTitle>
              <CardDescription>
                Completed and scheduled sessions recorded from your training plan.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!isLive ? (
                <div className="rounded-lg border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
                  Connect Supabase and sign in to view your saved workout history and
                  exercise completion records.
                </div>
              ) : history.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
                  No workouts logged yet. Check off exercises and mark a training day
                  complete to start building your history.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 pr-4">Session</th>
                        <th className="py-2.5 pr-4">Duration</th>
                        <th className="py-2.5 pr-4">Exercises</th>
                        <th className="py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {history.map((entry) => (
                        <tr key={entry.id}>
                          <td className="py-3 pr-4 font-mono text-xs tabular-nums text-muted-foreground">
                            {entry.sessionDate}
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-medium text-foreground">{entry.title}</p>
                            {entry.focus && (
                              <p className="text-xs text-muted-foreground">
                                {entry.focus}
                              </p>
                            )}
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs tabular-nums text-muted-foreground">
                            {entry.durationMin ? `${entry.durationMin} min` : "—"}
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs tabular-nums text-foreground">
                            {entry.exercisesCompleted}
                          </td>
                          <td className="py-3 text-right text-xs font-medium capitalize text-foreground">
                            {entry.status.replace("_", " ")}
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

      <GeneratePlanDialog
        open={generatorOpen}
        onOpenChange={setGeneratorOpen}
        account={account}
        hasExistingPlan={Boolean(plan)}
        onPlanGenerated={handlePlanGenerated}
      />

      <OverwriteConfirmDialog
        open={overwriteOpen}
        onOpenChange={(next) => {
          setOverwriteOpen(next);
          if (!next) setPendingDraft(null);
        }}
        currentPlanName={plan?.name ?? "Active Plan"}
        draftPlan={pendingDraft?.plan ?? null}
        saving={savingPlan}
        onConfirm={() => {
          if (!pendingDraft) return;
          void commitDraftPlan(pendingDraft.plan, pendingDraft.request, true);
        }}
      />

      <ReplaceExerciseDialog
        open={Boolean(replaceTarget)}
        onOpenChange={(next) => {
          if (!next) setReplaceTarget(null);
        }}
        currentExercise={replaceTarget}
        gender={profileGender}
        saving={replacingExercise}
        onSelectReplacement={(replacement, reason) => {
          void handleReplaceExercise(replacement, reason);
        }}
      />

      <ExerciseDetailsDialog
        open={Boolean(detailExercise)}
        onOpenChange={(next) => {
          if (!next) setDetailExercise(null);
        }}
        exercise={detailExercise}
        gender={profileGender}
        onRequestReplace={(exercise) => setReplaceTarget(exercise)}
      />
    </div>
  );
}
