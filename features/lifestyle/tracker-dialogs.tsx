import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, Loader2, Search } from "lucide-react";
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
import { FoodThumbnail } from "@/components/ui/media-thumbnail";
import { Textarea } from "@/components/ui/textarea";
import {
  FOOD_DATABASE,
  findFoodById,
  type FoodRecord,
} from "@/lib/nutrition/food-database";
import { kgToLbs, lbsToKg } from "@/lib/onboarding/validation";
import {
  getLocalIsoDate,
  type MealLogRow,
  type SleepLogRow,
  type WaterLogRow,
  type WeightLogRow,
  type WorkoutSessionRow,
} from "@/services/tracker.service";
import type { UnitSystem } from "@/types/database";

const SERVING_PRESETS = [0.5, 1, 1.5, 2, 3];
const WATER_SERVINGS = [
  { label: "Small glass", ml: 200 },
  { label: "Standard glass", ml: 250 },
  { label: "Mug", ml: 350 },
  { label: "Bottle", ml: 500 },
  { label: "Flask", ml: 750 },
  { label: "Jug", ml: 1000 },
];

interface FoodSearchMealDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate: string;
  editingMeal: MealLogRow | null;
  existingMealsOnDate: MealLogRow[];
  saving: boolean;
  onSave: (payload: {
    id?: string;
    logged_date: string;
    meal_slot: "breakfast" | "lunch" | "dinner" | "snack";
    title: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }) => Promise<void>;
}

export function FoodSearchMealDialog({
  open,
  onOpenChange,
  defaultDate,
  editingMeal,
  existingMealsOnDate,
  saving,
  onSave,
}: FoodSearchMealDialogProps) {
  const [query, setQuery] = useState("");
  const [selectedFoodId, setSelectedFoodId] = useState<string>("");
  const [multiplier, setMultiplier] = useState("1");
  const [loggedDate, setLoggedDate] = useState(defaultDate);
  const [mealSlot, setMealSlot] = useState<
    "breakfast" | "lunch" | "dinner" | "snack"
  >("lunch");
  const [title, setTitle] = useState("");
  const [calories, setCalories] = useState("");
  const [proteinG, setProteinG] = useState("");
  const [carbsG, setCarbsG] = useState("");
  const [fatG, setFatG] = useState("");
  const [duplicateConfirmed, setDuplicateConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDuplicateConfirmed(false);
    setQuery("");
    setSelectedFoodId("");
    setMultiplier("1");

    if (editingMeal) {
      setLoggedDate(editingMeal.logged_date);
      setMealSlot(editingMeal.meal_slot);
      setTitle(editingMeal.title);
      setCalories(String(editingMeal.calories));
      setProteinG(String(editingMeal.protein_g));
      setCarbsG(String(editingMeal.carbs_g));
      setFatG(String(editingMeal.fat_g));
    } else {
      setLoggedDate(defaultDate);
      setMealSlot("lunch");
      setTitle("");
      setCalories("");
      setProteinG("");
      setCarbsG("");
      setFatG("");
    }
  }, [open, editingMeal, defaultDate]);

  const matchedFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FOOD_DATABASE.slice(0, 8);
    return FOOD_DATABASE.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q),
    ).slice(0, 12);
  }, [query]);

  const applyFood = (food: FoodRecord, multValue: number) => {
    setSelectedFoodId(food.id);
    setMultiplier(String(multValue));
    const servingLabel =
      multValue === 1 ? food.servingSize : `${multValue}× ${food.servingSize}`;
    setTitle(`${food.name} (${servingLabel})`.slice(0, 160));
    setCalories(String(Math.round(food.calories * multValue)));
    setProteinG(String(Math.round(food.proteinG * multValue * 10) / 10));
    setCarbsG(String(Math.round(food.carbsG * multValue * 10) / 10));
    setFatG(String(Math.round(food.fatG * multValue * 10) / 10));
    setDuplicateConfirmed(false);
  };

  const potentialDuplicate = useMemo(() => {
    if (editingMeal) return false;
    const cleanTitle = title.trim().toLowerCase();
    const calNum = Math.round(Number(calories) || 0);
    if (!cleanTitle) return false;
    return existingMealsOnDate.some(
      (m) =>
        m.logged_date === loggedDate &&
        m.meal_slot === mealSlot &&
        m.title.trim().toLowerCase() === cleanTitle &&
        m.calories === calNum,
    );
  }, [calories, editingMeal, existingMealsOnDate, loggedDate, mealSlot, title]);

  const todayIso = getLocalIsoDate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (loggedDate > todayIso) {
      setError("Future dates cannot be logged for meals.");
      return;
    }
    if (title.trim().length < 2) {
      setError("Search and pick a food or enter a meal name.");
      return;
    }
    const calNum = Number(calories);
    if (!Number.isFinite(calNum) || calNum < 0 || calNum > 6000) {
      setError("Enter valid calories between 0 and 6,000.");
      return;
    }
    if (potentialDuplicate && !duplicateConfirmed) {
      setError(
        "This exact meal already exists for this date and slot. Confirm below if you intended to log it again.",
      );
      return;
    }

    try {
      await onSave({
        id: editingMeal?.id,
        logged_date: loggedDate,
        meal_slot: mealSlot,
        title: title.trim(),
        calories: calNum,
        protein_g: Number(proteinG) || 0,
        carbs_g: Number(carbsG) || 0,
        fat_g: Number(fatG) || 0,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save meal.");
    }
  };

  const selectedFood = selectedFoodId ? findFoodById(selectedFoodId) : undefined;

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editingMeal ? "Edit meal entry" : "Log food & meal"}</DialogTitle>
          <DialogDescription>
            Search verified Indian &amp; staple foods, choose your serving size, or
            enter a custom meal directly.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!editingMeal && (
            <div className="space-y-2 rounded-lg border border-border bg-muted/25 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search roti, dal, rajma, paneer, eggs, chicken, oats..."
                  className="pl-9 bg-background"
                />
              </div>

              <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                {matchedFoods.map((food) => (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => applyFood(food, Number(multiplier) || 1)}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                      selectedFoodId === food.id
                        ? "bg-primary/15 text-foreground"
                        : "hover:bg-muted text-foreground"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <FoodThumbnail foodName={food.name} size="xs" />
                      <span className="truncate font-medium">{food.name}</span>
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
                      {food.calories} kcal · {food.proteinG}g P
                    </span>
                  </button>
                ))}
              </div>

              {selectedFood && (
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2">
                  <span className="text-xs text-muted-foreground">Serving size:</span>
                  {SERVING_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => applyFood(selectedFood, preset)}
                      className={`rounded-md border px-2.5 py-1 font-mono text-xs cursor-pointer ${
                        Number(multiplier) === preset
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {preset}×
                    </button>
                  ))}
                  <Input
                    type="number"
                    step="0.25"
                    min="0.25"
                    max="10"
                    value={multiplier}
                    aria-label="Custom serving multiplier"
                    onChange={(e) => {
                      const next = e.target.value;
                      setMultiplier(next);
                      const parsed = Number(next);
                      if (Number.isFinite(parsed) && parsed > 0) {
                        applyFood(selectedFood, parsed);
                      }
                    }}
                    className="h-7 w-16 text-xs"
                  />
                </div>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="tm-date">Date</Label>
              <Input
                id="tm-date"
                type="date"
                max={todayIso}
                value={loggedDate}
                onChange={(e) => setLoggedDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tm-slot">Meal slot</Label>
              <select
                id="tm-slot"
                value={mealSlot}
                onChange={(e) =>
                  setMealSlot(
                    e.target.value as "breakfast" | "lunch" | "dinner" | "snack",
                  )
                }
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="snack">Snack</option>
                <option value="dinner">Dinner</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tm-title">Meal description</Label>
            <Input
              id="tm-title"
              placeholder="e.g., Dal & 2 whole wheat rotis"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDuplicateConfirmed(false);
              }}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="tm-cal">Calories</Label>
              <Input
                id="tm-cal"
                type="number"
                min="0"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tm-p">Protein (g)</Label>
              <Input
                id="tm-p"
                type="number"
                step="0.1"
                min="0"
                value={proteinG}
                onChange={(e) => setProteinG(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tm-c">Carbs (g)</Label>
              <Input
                id="tm-c"
                type="number"
                step="0.1"
                min="0"
                value={carbsG}
                onChange={(e) => setCarbsG(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tm-f">Fat (g)</Label>
              <Input
                id="tm-f"
                type="number"
                step="0.1"
                min="0"
                value={fatG}
                onChange={(e) => setFatG(e.target.value)}
              />
            </div>
          </div>

          {potentialDuplicate && (
            <label className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={duplicateConfirmed}
                onChange={(e) => setDuplicateConfirmed(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                An identical meal is already logged for this date and slot. Check to
                confirm logging another serving.
              </span>
            </label>
          )}

          {error && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-destructive" role="alert">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {editingMeal ? "Save changes" : "Add meal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface EditWaterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate: string;
  editingWater: WaterLogRow | null;
  saving: boolean;
  onSave: (payload: { id?: string; logged_date: string; amount_ml: number }) => Promise<void>;
}

export function EditWaterDialog({
  open,
  onOpenChange,
  defaultDate,
  editingWater,
  saving,
  onSave,
}: EditWaterDialogProps) {
  const [loggedDate, setLoggedDate] = useState(defaultDate);
  const [amountMl, setAmountMl] = useState("250");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setLoggedDate(editingWater?.logged_date ?? defaultDate);
    setAmountMl(String(editingWater?.amount_ml ?? 250));
  }, [open, editingWater, defaultDate]);

  const todayIso = getLocalIsoDate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (loggedDate > todayIso) {
      setError("Future dates cannot be logged for water intake.");
      return;
    }
    const num = Number(amountMl);
    if (!Number.isFinite(num) || num <= 0 || num > 4000) {
      setError("Enter a serving between 1 ml and 4,000 ml.");
      return;
    }
    try {
      await onSave({
        id: editingWater?.id,
        logged_date: loggedDate,
        amount_ml: Math.round(num),
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save water entry.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{editingWater ? "Edit water entry" : "Add water intake"}</DialogTitle>
          <DialogDescription>
            Pick a serving size or enter an exact volume in milliliters.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tw-date">Date</Label>
            <Input
              id="tw-date"
              type="date"
              max={todayIso}
              value={loggedDate}
              onChange={(e) => setLoggedDate(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {WATER_SERVINGS.map((preset) => (
              <Button
                key={preset.ml}
                type="button"
                size="sm"
                variant={Number(amountMl) === preset.ml ? "default" : "outline"}
                onClick={() => setAmountMl(String(preset.ml))}
              >
                {preset.ml} ml
              </Button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tw-ml">Volume (ml)</Label>
            <Input
              id="tw-ml"
              type="number"
              min="1"
              max="4000"
              value={amountMl}
              onChange={(e) => setAmountMl(e.target.value)}
              required
            />
          </div>
          {error && <p className="text-xs font-medium text-destructive">{error}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {editingWater ? "Save changes" : "Record water"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface EditWeightDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate: string;
  unitSystem: UnitSystem;
  editingWeight: WeightLogRow | null;
  existingDates: string[];
  saving: boolean;
  onSave: (payload: {
    id?: string;
    logged_date: string;
    weight_kg: number;
    notes?: string;
  }) => Promise<void>;
}

export function EditWeightDialog({
  open,
  onOpenChange,
  defaultDate,
  unitSystem,
  editingWeight,
  existingDates,
  saving,
  onSave,
}: EditWeightDialogProps) {
  const [loggedDate, setLoggedDate] = useState(defaultDate);
  const [value, setValue] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const unitLabel = unitSystem === "imperial" ? "lbs" : "kg";

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingWeight) {
      setLoggedDate(editingWeight.logged_date);
      setValue(
        String(
          unitSystem === "imperial"
            ? Math.round(kgToLbs(editingWeight.weight_kg) * 10) / 10
            : editingWeight.weight_kg,
        ),
      );
      setNotes(editingWeight.notes ?? "");
    } else {
      setLoggedDate(defaultDate);
      setValue("");
      setNotes("");
    }
  }, [open, editingWeight, defaultDate, unitSystem]);

  const willUpdateExisting =
    !editingWeight && existingDates.includes(loggedDate);

  const todayIso = getLocalIsoDate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (loggedDate > todayIso) {
      setError("Future dates cannot be logged for body weight.");
      return;
    }
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) {
      setError(`Enter a valid weight in ${unitLabel}.`);
      return;
    }
    const kg = unitSystem === "imperial" ? lbsToKg(num) : num;
    if (kg < 20 || kg > 400) {
      setError("Weight value is outside valid range.");
      return;
    }
    try {
      await onSave({
        id: editingWeight?.id,
        logged_date: loggedDate,
        weight_kg: kg,
        notes: notes.trim() || undefined,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save weight.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editingWeight ? "Edit weight entry" : "Record body weight"}
          </DialogTitle>
          <DialogDescription>
            Stores one clean check-in per date to avoid accidental duplicates.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="twt-date">Date</Label>
            <Input
              id="twt-date"
              type="date"
              max={todayIso}
              value={loggedDate}
              onChange={(e) => setLoggedDate(e.target.value)}
              required
            />
          </div>
          {willUpdateExisting && (
            <p className="rounded-md border border-primary/25 bg-primary/5 px-3 py-2 text-xs text-foreground">
              A weigh-in already exists on {loggedDate}. Saving will update it
              instead of creating a duplicate.
            </p>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="twt-val">Weight ({unitLabel})</Label>
            <Input
              id="twt-val"
              type="number"
              step="0.1"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={unitSystem === "imperial" ? "e.g., 160.5" : "e.g., 72.8"}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="twt-notes">Notes (optional)</Label>
            <Textarea
              id="twt-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Morning fasted check-in"
            />
          </div>
          {error && <p className="text-xs font-medium text-destructive">{error}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {willUpdateExisting || editingWeight ? "Update weight" : "Save weight"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface EditWorkoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate: string;
  editingWorkout: WorkoutSessionRow | null;
  saving: boolean;
  onSave: (payload: {
    id?: string;
    session_date: string;
    title: string;
    focus?: string;
    duration_min?: number | null;
    status: "scheduled" | "in_progress" | "completed" | "skipped";
  }) => Promise<void>;
}

export function EditWorkoutDialog({
  open,
  onOpenChange,
  defaultDate,
  editingWorkout,
  saving,
  onSave,
}: EditWorkoutDialogProps) {
  const [sessionDate, setSessionDate] = useState(defaultDate);
  const [title, setTitle] = useState("");
  const [focus, setFocus] = useState("");
  const [durationMin, setDurationMin] = useState("45");
  const [status, setStatus] = useState<
    "scheduled" | "in_progress" | "completed" | "skipped"
  >("completed");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingWorkout) {
      setSessionDate(editingWorkout.session_date);
      setTitle(editingWorkout.title);
      setFocus(editingWorkout.focus ?? "");
      setDurationMin(
        editingWorkout.duration_min ? String(editingWorkout.duration_min) : "",
      );
      setStatus(editingWorkout.status);
    } else {
      setSessionDate(defaultDate);
      setTitle("");
      setFocus("");
      setDurationMin("45");
      setStatus("completed");
    }
  }, [open, editingWorkout, defaultDate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 2) {
      setError("Enter a workout session title.");
      return;
    }
    try {
      await onSave({
        id: editingWorkout?.id,
        session_date: sessionDate,
        title: title.trim(),
        focus: focus.trim() || undefined,
        duration_min: durationMin ? Number(durationMin) : null,
        status,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save session.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editingWorkout ? "Edit workout session" : "Log workout session"}
          </DialogTitle>
          <DialogDescription>
            Record training duration and completion status for your consistency view.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="two-date">Date</Label>
              <Input
                id="two-date"
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="two-status">Status</Label>
              <select
                id="two-status"
                value={status}
                onChange={(e) =>
                  setStatus(
                    e.target.value as
                      | "scheduled"
                      | "in_progress"
                      | "completed"
                      | "skipped",
                  )
                }
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="completed">Completed</option>
                <option value="in_progress">In progress</option>
                <option value="scheduled">Scheduled</option>
                <option value="skipped">Skipped</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="two-title">Session title</Label>
            <Input
              id="two-title"
              placeholder="e.g., Full-Body Strength"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="two-focus">Focus (optional)</Label>
              <Input
                id="two-focus"
                placeholder="e.g., Upper push & pull"
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="two-dur">Duration (min)</Label>
              <Input
                id="two-dur"
                type="number"
                min="5"
                max="300"
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
              />
            </div>
          </div>
          {error && <p className="text-xs font-medium text-destructive">{error}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {editingWorkout ? "Save changes" : "Save session"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface EditSleepDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate: string;
  editingSleep: SleepLogRow | null;
  saving: boolean;
  onSave: (payload: {
    logged_date: string;
    duration_hours: number;
    quality: number | null;
    notes?: string;
  }) => Promise<void>;
}

export function EditSleepDialog({
  open,
  onOpenChange,
  defaultDate,
  editingSleep,
  saving,
  onSave,
}: EditSleepDialogProps) {
  const [loggedDate, setLoggedDate] = useState(defaultDate);
  const [hours, setHours] = useState("7.5");
  const [quality, setQuality] = useState("4");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingSleep) {
      setLoggedDate(editingSleep.logged_date);
      setHours(String(editingSleep.duration_hours));
      setQuality(editingSleep.quality ? String(editingSleep.quality) : "");
      setNotes(editingSleep.notes ?? "");
    } else {
      setLoggedDate(defaultDate);
      setHours("7.5");
      setQuality("4");
      setNotes("");
    }
  }, [open, editingSleep, defaultDate]);

  const todayIso = getLocalIsoDate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (loggedDate > todayIso) {
      setError("Future dates cannot be logged for sleep.");
      return;
    }
    const num = Number(hours);
    if (!Number.isFinite(num) || num < 0.5 || num > 18) {
      setError("Enter sleep duration between 0.5 and 18 hours.");
      return;
    }
    try {
      await onSave({
        logged_date: loggedDate,
        duration_hours: num,
        quality: quality ? Number(quality) : null,
        notes: notes.trim() || undefined,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save sleep entry.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editingSleep ? "Edit sleep log" : "Log sleep duration"}
          </DialogTitle>
          <DialogDescription>
            Stores one record per date — saving again for the same date updates it
            cleanly.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ts-date">Date</Label>
              <Input
                id="ts-date"
                type="date"
                max={todayIso}
                value={loggedDate}
                onChange={(e) => setLoggedDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ts-hours">Duration (hours)</Label>
              <Input
                id="ts-hours"
                type="number"
                step="0.25"
                min="0.5"
                max="18"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ts-quality">Rest quality (optional)</Label>
            <select
              id="ts-quality"
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Not rated</option>
              <option value="5">5 — Very rested</option>
              <option value="4">4 — Good</option>
              <option value="3">3 — Fair</option>
              <option value="2">2 — Light / restless</option>
              <option value="1">1 — Poor</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ts-notes">Notes (optional)</Label>
            <Textarea
              id="ts-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Woke up refreshed before alarm"
            />
          </div>
          {error && <p className="text-xs font-medium text-destructive">{error}</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {editingSleep ? "Update sleep" : "Save sleep"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
