import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ExerciseThumbnail } from "@/components/ui/media-thumbnail";
import { Textarea } from "@/components/ui/textarea";
import {
  EXERCISE_LIBRARY,
  findLibraryExerciseById,
  type ExerciseEquipment,
  type LibraryExercise,
} from "@/lib/workouts/exercise-library";
import {
  GenerateWorkoutRequestSchema,
  type GenerateWorkoutRequest,
  type GeneratedWorkoutPlan,
} from "@/lib/workouts/schema";
import type { AccountSnapshot } from "@/services/account.service";
import {
  workoutService,
  type HydratedWorkoutExercise,
} from "@/services/workout.service";
import { cn } from "@/lib/utils";

const ALL_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
type Weekday = (typeof ALL_DAYS)[number];

const ALL_EQUIPMENT: Array<{ id: ExerciseEquipment; label: string }> = [
  { id: "barbell", label: "Barbell" },
  { id: "dumbbell", label: "Dumbbells" },
  { id: "bodyweight", label: "Bodyweight" },
  { id: "machine", label: "Machines" },
  { id: "cable", label: "Cables" },
  { id: "band", label: "Bands" },
  { id: "cardio", label: "Cardio" },
];

const DEFAULT_EQUIPMENT_BY_ENV: Record<"gym" | "home" | "hybrid", ExerciseEquipment[]> = {
  gym: ["barbell", "dumbbell", "bodyweight", "machine", "cable", "cardio"],
  home: ["dumbbell", "bodyweight", "band"],
  hybrid: ["dumbbell", "bodyweight", "machine", "cable", "band", "cardio"],
};

function normalizeDays(input: string[] | undefined): Weekday[] {
  const valid = (input ?? [])
    .map((day) => day.slice(0, 3))
    .map((abbr) => abbr.charAt(0).toUpperCase() + abbr.slice(1).toLowerCase())
    .filter((abbr): abbr is Weekday => (ALL_DAYS as readonly string[]).includes(abbr));
  return valid.length > 0 ? Array.from(new Set(valid)) : ["Mon", "Wed", "Fri"];
}

interface GeneratePlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: AccountSnapshot | null;
  hasExistingPlan: boolean;
  onPlanGenerated: (plan: GeneratedWorkoutPlan, request: GenerateWorkoutRequest) => void;
}

export function GeneratePlanDialog({
  open,
  onOpenChange,
  account,
  hasExistingPlan,
  onPlanGenerated,
}: GeneratePlanDialogProps) {
  const [planName, setPlanName] = useState("");
  const [goalFocus, setGoalFocus] = useState("general-fitness");
  const [experienceLevel, setExperienceLevel] = useState<
    "beginner" | "intermediate" | "advanced"
  >("beginner");
  const [availableDays, setAvailableDays] = useState<Weekday[]>(["Mon", "Wed", "Fri"]);
  const [durationMinutes, setDurationMinutes] = useState("45");
  const [workoutEnvironment, setWorkoutEnvironment] = useState<"gym" | "home" | "hybrid">(
    "gym",
  );
  const [equipment, setEquipment] = useState<ExerciseEquipment[]>(
    DEFAULT_EQUIPMENT_BY_ENV.gym,
  );
  const [injuries, setInjuries] = useState("");
  const [exerciseLimitations, setExerciseLimitations] = useState("");
  const [healthRestrictions, setHealthRestrictions] = useState("");
  const [customNotes, setCustomNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const env = account?.lifestyle?.workout_environment ?? "gym";
    setGoalFocus(account?.profile?.goal_focus ?? "general-fitness");
    setExperienceLevel(account?.profile?.experience_level ?? "beginner");
    setAvailableDays(normalizeDays(account?.lifestyle?.available_workout_days));
    setDurationMinutes(
      String(account?.lifestyle?.available_workout_duration_min ?? 45),
    );
    setWorkoutEnvironment(env);
    setEquipment(DEFAULT_EQUIPMENT_BY_ENV[env]);
    setInjuries(account?.safetyProfile?.injuries ?? "");
    setExerciseLimitations(account?.safetyProfile?.exercise_limitations ?? "");
    setHealthRestrictions(account?.safetyProfile?.health_restrictions ?? "");
    setError(null);
  }, [open, account]);

  const toggleDay = (day: Weekday) => {
    setAvailableDays((prev) =>
      prev.includes(day)
        ? prev.length > 1
          ? prev.filter((item) => item !== day)
          : prev
        : ALL_DAYS.filter((item) => item === day || prev.includes(item)),
    );
  };

  const toggleEquipment = (item: ExerciseEquipment) => {
    setEquipment((prev) =>
      prev.includes(item)
        ? prev.length > 1
          ? prev.filter((eq) => eq !== item)
          : prev
        : [...prev, item],
    );
  };

  const handleEnvironmentChange = (nextEnv: "gym" | "home" | "hybrid") => {
    setWorkoutEnvironment(nextEnv);
    setEquipment(DEFAULT_EQUIPMENT_BY_ENV[nextEnv]);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const parsedRequest = GenerateWorkoutRequestSchema.safeParse({
      planName: planName.trim() || undefined,
      goalFocus: goalFocus.trim(),
      fitnessGoals: account?.profile?.fitness_goals ?? [],
      experienceLevel,
      availableDays,
      durationMinutes: Number(durationMinutes) || 45,
      workoutEnvironment,
      equipment,
      injuries: injuries.trim(),
      exerciseLimitations: exerciseLimitations.trim(),
      healthRestrictions: healthRestrictions.trim(),
      customNotes: customNotes.trim(),
    });

    if (!parsedRequest.success) {
      setError(
        parsedRequest.error.issues[0]?.message ??
          "Please check your plan settings and try again.",
      );
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setSubmitting(true);
    try {
      const plan = await workoutService.generatePlan(parsedRequest.data, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      onOpenChange(false);
      onPlanGenerated(plan, parsedRequest.data);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate workout plan right now.",
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setSubmitting(false);
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          handleCancel();
        } else {
          onOpenChange(true);
        }
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {hasExistingPlan ? "Regenerate weekly workout plan" : "Generate AI workout plan"}
          </DialogTitle>
          <DialogDescription>
            Creates a balanced 7-day schedule tailored to your experience, available
            days, equipment, and limitations.
            {hasExistingPlan
              ? " You will review and confirm before replacing your active plan."
              : ""}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="gen-plan-name">Plan name (optional)</Label>
              <Input
                id="gen-plan-name"
                placeholder="e.g., Spring Strength Block"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                disabled={submitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="gen-goal">Primary focus</Label>
              <select
                id="gen-goal"
                value={goalFocus}
                onChange={(e) => setGoalFocus(e.target.value)}
                disabled={submitting}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="general-fitness">General Fitness</option>
                <option value="weight-loss">Weight Loss</option>
                <option value="muscle-gain">Muscle Gain</option>
                <option value="body-recomposition">Body Recomposition</option>
                <option value="strength">Strength Improvement</option>
                <option value="endurance">Endurance Improvement</option>
                <option value="healthy-lifestyle">Healthy Lifestyle</option>
                <option value="mobility">Mobility & Recovery</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="gen-exp">Experience</Label>
              <select
                id="gen-exp"
                value={experienceLevel}
                onChange={(e) =>
                  setExperienceLevel(
                    e.target.value as "beginner" | "intermediate" | "advanced",
                  )
                }
                disabled={submitting}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="gen-env">Environment</Label>
              <select
                id="gen-env"
                value={workoutEnvironment}
                onChange={(e) =>
                  handleEnvironmentChange(e.target.value as "gym" | "home" | "hybrid")
                }
                disabled={submitting}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="gym">Gym</option>
                <option value="home">Home</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="gen-duration">Minutes per session</Label>
              <Input
                id="gen-duration"
                type="number"
                min={15}
                max={120}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Available training days</Label>
            <div className="flex flex-wrap gap-2">
              {ALL_DAYS.map((day) => {
                const selected = availableDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    disabled={submitting}
                    onClick={() => toggleDay(day)}
                    className={cn(
                      "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                    )}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              Unselected days are automatically scheduled as recovery or light mobility days.
            </p>
          </div>

          <div className="space-y-2">
            <Label>Available equipment</Label>
            <div className="flex flex-wrap gap-2">
              {ALL_EQUIPMENT.map((item) => {
                const selected = equipment.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => toggleEquipment(item.id)}
                    className={cn(
                      "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      selected
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Safety and limitations
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="gen-injuries" className="text-xs">
                  Injuries
                </Label>
                <Input
                  id="gen-injuries"
                  placeholder="e.g., mild right knee discomfort"
                  value={injuries}
                  onChange={(e) => setInjuries(e.target.value)}
                  disabled={submitting}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gen-limitations" className="text-xs">
                  Exercise limitations
                </Label>
                <Input
                  id="gen-limitations"
                  placeholder="e.g., avoid overhead pressing"
                  value={exerciseLimitations}
                  onChange={(e) => setExerciseLimitations(e.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gen-health" className="text-xs">
                Relevant health restrictions (optional)
              </Label>
              <Input
                id="gen-health"
                placeholder="Any condition a coach should keep in mind"
                value={healthRestrictions}
                onChange={(e) => setHealthRestrictions(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="gen-notes">Additional preferences (optional)</Label>
            <Textarea
              id="gen-notes"
              rows={2}
              placeholder="e.g., prefer shorter rest times, focus on posture and core stability"
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              disabled={submitting}
            />
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Generated plans provide general fitness guidance only and are not medical
            advice. Never train through sharp pain, dizziness, or worsening symptoms.
          </p>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Generating plan...
                </>
              ) : (
                <>
                  <Sparkles />
                  {hasExistingPlan ? "Draft updated plan" : "Generate weekly plan"}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface OverwriteConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPlanName: string;
  draftPlan: GeneratedWorkoutPlan | null;
  saving: boolean;
  onConfirm: () => void;
}

export function OverwriteConfirmDialog({
  open,
  onOpenChange,
  currentPlanName,
  draftPlan,
  saving,
  onConfirm,
}: OverwriteConfirmDialogProps) {
  const trainingDays = draftPlan
    ? draftPlan.days.filter((d) => !d.isRecoveryDay).length
    : 0;

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Replace your active workout plan?</DialogTitle>
          <DialogDescription>
            Your current plan ({currentPlanName}) will be archived so your past
            workout history stays intact.
          </DialogDescription>
        </DialogHeader>

        {draftPlan && (
          <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-4 text-sm">
            <p className="font-semibold text-foreground">{draftPlan.name}</p>
            <p className="text-muted-foreground">{draftPlan.summary}</p>
            <p className="font-mono text-xs tabular-nums text-muted-foreground">
              {trainingDays} training days · {7 - trainingDays} recovery days
            </p>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Keep current plan
          </Button>
          <Button type="button" disabled={saving} onClick={onConfirm}>
            {saving ? (
              <>
                <Loader2 className="animate-spin" />
                Saving...
              </>
            ) : (
              "Confirm and replace"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ReplaceExerciseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentExercise: HydratedWorkoutExercise | null;
  gender?: string | null;
  saving: boolean;
  onSelectReplacement: (replacement: LibraryExercise, reason: string) => void;
}

export function ReplaceExerciseDialog({
  open,
  onOpenChange,
  currentExercise,
  gender,
  saving,
  onSelectReplacement,
}: ReplaceExerciseDialogProps) {
  const [query, setQuery] = useState("");
  const [equipmentFilter, setEquipmentFilter] = useState<"all" | ExerciseEquipment>(
    "all",
  );

  useEffect(() => {
    if (open) {
      setQuery("");
      setEquipmentFilter("all");
    }
  }, [open]);

  const suggested = useMemo(() => {
    if (!currentExercise) {
      return [];
    }
    return currentExercise.alternatives
      .map((id) => findLibraryExerciseById(id))
      .filter((item): item is LibraryExercise => Boolean(item))
      .filter((item) => item.id !== currentExercise.exercise_id);
  }, [currentExercise]);

  const filteredCatalog = useMemo(() => {
    const suggestedIds = new Set(suggested.map((s) => s.id));
    const q = query.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter((ex) => {
      if (currentExercise && ex.id === currentExercise.exercise_id) return false;
      if (suggestedIds.has(ex.id) && !q && equipmentFilter === "all") return false;
      if (equipmentFilter !== "all" && ex.equipment !== equipmentFilter) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.targetMuscle.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [currentExercise, equipmentFilter, query, suggested]);

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Replace exercise</DialogTitle>
          <DialogDescription>
            {currentExercise
              ? `Choose a substitute for ${currentExercise.exercise_name} (${currentExercise.target_muscle}).`
              : "Choose an alternative from the structured exercise library."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-[1fr_160px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by exercise or muscle..."
                className="pl-9"
              />
            </div>
            <select
              aria-label="Filter equipment"
              value={equipmentFilter}
              onChange={(e) =>
                setEquipmentFilter(e.target.value as "all" | ExerciseEquipment)
              }
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All equipment</option>
              {ALL_EQUIPMENT.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.label}
                </option>
              ))}
            </select>
          </div>

          {suggested.length > 0 && !query.trim() && equipmentFilter === "all" && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Recommended alternatives
              </p>
              <div className="space-y-2">
                {suggested.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      onSelectReplacement(
                        item,
                        `Replaced ${currentExercise?.exercise_name ?? "previous movement"} with a recommended ${item.targetMuscle.toLowerCase()} alternative.`,
                      )
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary/5 p-3 text-left transition-colors hover:bg-primary/10 cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <ExerciseThumbnail
                        exerciseName={item.name}
                        muscleGroup={item.targetMuscle}
                        gender={gender}
                        className="h-10 w-16"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {item.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.targetMuscle} · {item.equipment} · {item.setsGuidance},{" "}
                          {item.repsGuidance}
                        </p>
                      </div>
                    </div>
                    <ArrowLeftRight className="h-4 w-4 shrink-0 text-primary" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Exercise library ({filteredCatalog.length})
            </p>
            {filteredCatalog.length === 0 ? (
              <p className="rounded-lg border border-border px-4 py-6 text-center text-sm text-muted-foreground">
                No matching exercises found.
              </p>
            ) : (
              <div className="space-y-2">
                {filteredCatalog.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      onSelectReplacement(
                        item,
                        `Swapped manually from the exercise library to target ${item.targetMuscle.toLowerCase()} with ${item.equipment}.`,
                      )
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:bg-muted/50 cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <ExerciseThumbnail
                        exerciseName={item.name}
                        muscleGroup={item.targetMuscle}
                        gender={gender}
                        className="h-10 w-16"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {item.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.targetMuscle} · {item.equipment} · {item.difficulty}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                      {item.repsGuidance}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface ExerciseDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exercise: HydratedWorkoutExercise | null;
  gender?: string | null;
  onRequestReplace: (exercise: HydratedWorkoutExercise) => void;
}

export function ExerciseDetailsDialog({
  open,
  onOpenChange,
  exercise,
  gender,
  onRequestReplace,
}: ExerciseDetailsDialogProps) {
  const alternatives = useMemo(() => {
    if (!exercise) return [];
    return exercise.alternatives
      .map((id) => findLibraryExerciseById(id))
      .filter((item): item is LibraryExercise => Boolean(item));
  }, [exercise]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        {exercise && (
          <>
            <DialogHeader>
              <DialogTitle>{exercise.exercise_name}</DialogTitle>
              <DialogDescription>
                {exercise.target_muscle} · {exercise.equipment} · {exercise.difficulty}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 text-sm">
              <ExerciseThumbnail
                exerciseName={exercise.exercise_name}
                muscleGroup={exercise.target_muscle}
                gender={gender}
                className="w-full rounded-lg"
              />
              <div className="grid grid-cols-3 gap-3 rounded-lg border border-border bg-muted/30 p-3">
                <div>
                  <p className="text-xs text-muted-foreground">Sets</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
                    {exercise.sets}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Reps</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
                    {exercise.reps}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Rest</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
                    {exercise.rest_sec > 0 ? `${exercise.rest_sec}s` : "—"}
                  </p>
                </div>
              </div>

              {exercise.secondary_muscles.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Secondary muscles
                  </p>
                  <p className="mt-1 text-foreground">
                    {exercise.secondary_muscles.join(", ")}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-muted-foreground">Instructions</p>
                <p className="mt-1 leading-relaxed text-foreground">
                  {exercise.instructions}
                </p>
              </div>

              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
                <p className="text-xs font-medium text-primary">Why this was selected</p>
                <p className="mt-1 leading-relaxed text-foreground">
                  {exercise.selection_reason}
                </p>
              </div>

              {alternatives.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Compatible alternatives
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    {alternatives.map((alt) => alt.name).join(" · ")}
                  </p>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onRequestReplace(exercise);
                }}
              >
                <ArrowLeftRight />
                Replace exercise
              </Button>
              <Button type="button" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
