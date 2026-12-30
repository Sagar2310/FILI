import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Loader2,
  Search,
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
import { FoodThumbnail } from "@/components/ui/media-thumbnail";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  FOOD_DATABASE,
  findFoodById,
  isFoodCompatibleWithDiet,
  type FoodRecord,
} from "@/lib/nutrition/food-database";
import {
  GenerateMealPlanRequestSchema,
  type GenerateMealPlanRequest,
  type GeneratedMealPlan,
} from "@/lib/nutrition/schema";
import type { AccountSnapshot } from "@/services/account.service";
import {
  nutritionService,
  type MealItemDraft,
  type MealPlanItemRow,
} from "@/services/nutrition.service";
import { getTodayDayLabel } from "@/services/workout.service";
import type { DietType } from "@/types/database";

const MEAL_SLOTS: Array<{ id: "breakfast" | "lunch" | "snack" | "dinner"; label: string }> = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "snack", label: "Snack" },
  { id: "dinner", label: "Dinner" },
];

interface GenerateMealPlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: AccountSnapshot | null;
  targets: {
    calorieTarget: number;
    proteinTargetG: number;
    carbsTargetG: number;
    fatTargetG: number;
  };
  defaultDietType: DietType;
  hasExistingPlan: boolean;
  onPlanGenerated: (
    plan: GeneratedMealPlan,
    request: GenerateMealPlanRequest,
  ) => void;
}

export function GenerateMealPlanDialog({
  open,
  onOpenChange,
  account,
  targets,
  defaultDietType,
  hasExistingPlan,
  onPlanGenerated,
}: GenerateMealPlanDialogProps) {
  const [planName, setPlanName] = useState("");
  const [scope, setScope] = useState<"daily" | "weekly">("daily");
  const [dietType, setDietType] = useState<DietType>(defaultDietType);
  const [allergiesText, setAllergiesText] = useState("");
  const [restrictionsText, setRestrictionsText] = useState("");
  const [foodPreferences, setFoodPreferences] = useState("");
  const [scheduleNote, setScheduleNote] = useState("");
  const [preferAffordableIndian, setPreferAffordableIndian] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleCancel = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setSubmitting(false);
    setError(null);
    onOpenChange(false);
  };

  useEffect(() => {
    if (!open) return;
    setDietType(account?.nutritionPreferences?.diet_type ?? defaultDietType);
    setAllergiesText(
      (account?.nutritionPreferences?.food_allergies ?? []).join(", "),
    );
    setRestrictionsText(
      (account?.nutritionPreferences?.dietary_restrictions ?? []).join(", "),
    );
    setFoodPreferences(account?.nutritionPreferences?.food_preferences ?? "");
    const workHours = account?.lifestyle?.working_hours_per_week;
    const workoutTime = account?.lifestyle?.preferred_workout_time;
    setScheduleNote(
      [
        workHours ? `~${workHours} hrs/week work` : "",
        workoutTime ? `prefers ${workoutTime} workouts` : "",
      ]
        .filter(Boolean)
        .join(", "),
    );
    setError(null);
  }, [open, account, defaultDietType]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const parsed = GenerateMealPlanRequestSchema.safeParse({
      planName: planName.trim() || undefined,
      scope,
      dietType,
      goalFocus: account?.profile?.goal_focus ?? "general-fitness",
      calorieTarget: Math.round(targets.calorieTarget),
      proteinTargetG: Math.round(targets.proteinTargetG),
      carbsTargetG: Math.round(targets.carbsTargetG),
      fatTargetG: Math.round(targets.fatTargetG),
      foodAllergies: allergiesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      dietaryRestrictions: restrictionsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      foodPreferences: foodPreferences.trim(),
      scheduleNote: scheduleNote.trim(),
      preferAffordableIndian,
      ...(scope === "daily" ? { preferredDayLabel: getTodayDayLabel() } : {}),
    });

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ??
          "Please verify your nutrition preferences and targets.",
      );
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSubmitting(true);
    try {
      const plan = await nutritionService.generatePlan(parsed.data, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      onOpenChange(false);
      onPlanGenerated(plan, parsed.data);
    } catch (err) {
      if (
        (err instanceof Error && err.name === "AbortError") ||
        controller.signal.aborted
      ) {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate meal plan right now.",
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setSubmitting(false);
    }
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
            {hasExistingPlan ? "Generate updated meal plan" : "Generate AI meal plan"}
          </DialogTitle>
          <DialogDescription>
            Creates a practical breakfast, lunch, snack, and dinner schedule grounded
            in IFCT 2017 and USDA FoodData Central reference portions.
            {hasExistingPlan
              ? " You will confirm before replacing your active meal plan."
              : ""}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              Estimated daily targets used:
            </span>{" "}
            <span className="font-mono tabular-nums text-foreground">
              {targets.calorieTarget} kcal · {targets.proteinTargetG} g P ·{" "}
              {targets.carbsTargetG} g C · {targets.fatTargetG} g F
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-1">
              <Label htmlFor="np-scope">Plan duration</Label>
              <select
                id="np-scope"
                value={scope}
                onChange={(e) => setScope(e.target.value as "daily" | "weekly")}
                disabled={submitting}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="daily">Daily plan (1 day)</option>
                <option value="weekly">Weekly plan (7 days)</option>
              </select>
            </div>

            <div className="space-y-1.5 sm:col-span-1">
              <Label htmlFor="np-diet">Dietary preference</Label>
              <select
                id="np-diet"
                value={dietType}
                onChange={(e) => setDietType(e.target.value as DietType)}
                disabled={submitting}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="vegetarian">Vegetarian</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non-vegetarian">Non-vegetarian</option>
                <option value="vegan">Vegan</option>
              </select>
            </div>

            <div className="space-y-1.5 sm:col-span-1">
              <Label htmlFor="np-name">Plan name (optional)</Label>
              <Input
                id="np-name"
                placeholder="e.g., Weekday High-Protein"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="np-allergies">Allergies (comma-separated)</Label>
              <Input
                id="np-allergies"
                placeholder="e.g., peanuts, soy, dairy"
                value={allergiesText}
                onChange={(e) => setAllergiesText(e.target.value)}
                disabled={submitting}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="np-restrictions">
                Dietary restrictions (comma-separated)
              </Label>
              <Input
                id="np-restrictions"
                placeholder="e.g., low sodium, no onion/garlic"
                value={restrictionsText}
                onChange={(e) => setRestrictionsText(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="np-prefs">Favorite foods or preferences</Label>
            <Textarea
              id="np-prefs"
              rows={2}
              placeholder="e.g., love dal-chawal, rajma, oats, curd, and simple homestyle meals"
              value={foodPreferences}
              onChange={(e) => setFoodPreferences(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="np-schedule">Daily schedule & prep note</Label>
            <Input
              id="np-schedule"
              placeholder="e.g., quick 10-minute breakfast, office tiffin lunch, early dinner"
              value={scheduleNote}
              onChange={(e) => setScheduleNote(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
            <div>
              <p className="text-sm font-medium text-foreground">
                Prefer affordable Indian meals
              </p>
              <p className="text-xs text-muted-foreground">
                Prioritizes budget-friendly staples like dal, roti, rice, curd, chana,
                soya, oats, seasonal fruits, and vegetables.
              </p>
            </div>
            <Switch
              checked={preferAffordableIndian}
              onCheckedChange={setPreferAffordableIndian}
              disabled={submitting}
            />
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Meal suggestions and nutritional figures are practical estimates based on
            standard reference data, not medical nutrition therapy.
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
                  Generating {scope} plan...
                </>
              ) : (
                <>
                  <Sparkles />
                  {hasExistingPlan ? "Draft updated plan" : `Generate ${scope} plan`}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface OverwriteMealPlanConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPlanName: string;
  draftPlan: GeneratedMealPlan | null;
  saving: boolean;
  onConfirm: () => void;
}

export function OverwriteMealPlanConfirmDialog({
  open,
  onOpenChange,
  currentPlanName,
  draftPlan,
  saving,
  onConfirm,
}: OverwriteMealPlanConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Replace your active meal plan?</DialogTitle>
          <DialogDescription>
            Your current plan ({currentPlanName}) will be archived so your logged
            meals and substitution history remain intact.
          </DialogDescription>
        </DialogHeader>

        {draftPlan && (
          <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-4 text-sm">
            <p className="font-semibold text-foreground">{draftPlan.name}</p>
            <p className="text-muted-foreground">{draftPlan.summary}</p>
            <p className="font-mono text-xs tabular-nums text-muted-foreground">
              {draftPlan.days.length}{" "}
              {draftPlan.days.length === 1 ? "day" : "days"} planned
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

interface EditMealItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "add" | "edit";
  initialSlot: "breakfast" | "lunch" | "snack" | "dinner";
  initialItem: MealPlanItemRow | null;
  dietType: DietType;
  saving: boolean;
  onSave: (draft: MealItemDraft) => void;
}

export function EditMealItemDialog({
  open,
  onOpenChange,
  mode,
  initialSlot,
  initialItem,
  dietType,
  saving,
  onSave,
}: EditMealItemDialogProps) {
  const [mealSlot, setMealSlot] = useState<
    "breakfast" | "lunch" | "snack" | "dinner"
  >(initialSlot);
  const [selectedFoodId, setSelectedFoodId] = useState<string>("");
  const [servings, setServings] = useState("1");
  const [name, setName] = useState("");
  const [servingSize, setServingSize] = useState("");
  const [calories, setCalories] = useState("0");
  const [proteinG, setProteinG] = useState("0");
  const [carbsG, setCarbsG] = useState("0");
  const [fatG, setFatG] = useState("0");
  const [source, setSource] = useState("User entry");
  const [preparationNote, setPreparationNote] = useState("");

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initialItem) {
      setMealSlot(initialItem.meal_slot);
      setSelectedFoodId(initialItem.food_id ?? "");
      setServings("1");
      setName(initialItem.name);
      setServingSize(initialItem.serving_size);
      setCalories(String(initialItem.calories));
      setProteinG(String(initialItem.protein_g));
      setCarbsG(String(initialItem.carbs_g));
      setFatG(String(initialItem.fat_g));
      setSource(initialItem.source);
      setPreparationNote(initialItem.preparation_note);
    } else {
      setMealSlot(initialSlot);
      setSelectedFoodId("");
      setServings("1");
      setName("");
      setServingSize("1 serving");
      setCalories("150");
      setProteinG("6");
      setCarbsG("20");
      setFatG("4");
      setSource("User entry");
      setPreparationNote("");
    }
  }, [open, mode, initialItem, initialSlot]);

  const compatibleFoods = useMemo(
    () => FOOD_DATABASE.filter((food) => isFoodCompatibleWithDiet(food, dietType)),
    [dietType],
  );

  const applyFoodSelection = (foodId: string, multiplierRaw: string) => {
    setSelectedFoodId(foodId);
    const food = findFoodById(foodId);
    if (!food) return;
    const mult = Math.max(0.25, Math.min(8, Number(multiplierRaw) || 1));
    setName(food.name);
    setServingSize(mult === 1 ? food.servingSize : `${mult}× (${food.servingSize})`);
    setCalories(String(Math.round(food.calories * mult)));
    setProteinG(String(Math.round(food.proteinG * mult * 10) / 10));
    setCarbsG(String(Math.round(food.carbsG * mult * 10) / 10));
    setFatG(String(Math.round(food.fatG * mult * 10) / 10));
    setSource(food.source);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onSave({
      meal_slot: mealSlot,
      food_id: selectedFoodId || null,
      name: name.trim(),
      serving_size: servingSize.trim() || "1 serving",
      calories: Math.max(0, Number(calories) || 0),
      protein_g: Math.max(0, Number(proteinG) || 0),
      carbs_g: Math.max(0, Number(carbsG) || 0),
      fat_g: Math.max(0, Number(fatG) || 0),
      source: source.trim() || "User entry",
      selection_reason:
        initialItem?.selection_reason ||
        "Added or customized directly by you in your meal plan.",
      alternatives: initialItem?.alternatives ?? [],
      preparation_note: preparationNote.trim(),
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {mode === "edit" ? "Edit meal item" : "Add meal item"}
          </DialogTitle>
          <DialogDescription>
            Pick a reference food from the Indian &amp; global database to auto-fill
            nutrition values, or enter custom values directly.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
            <div className="space-y-1.5">
              <Label htmlFor="edit-food-pick">Quick-fill from food database</Label>
              <select
                id="edit-food-pick"
                value={selectedFoodId}
                onChange={(e) => applyFoodSelection(e.target.value, servings)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Custom entry</option>
                {compatibleFoods.map((food) => (
                  <option key={food.id} value={food.id}>
                    {food.name} ({food.calories} kcal)
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-servings">Servings</Label>
              <Input
                id="edit-servings"
                type="number"
                step="0.5"
                min="0.25"
                max="8"
                value={servings}
                disabled={!selectedFoodId}
                onChange={(e) => {
                  setServings(e.target.value);
                  if (selectedFoodId) {
                    applyFoodSelection(selectedFoodId, e.target.value);
                  }
                }}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-slot">Meal slot</Label>
              <select
                id="edit-slot"
                value={mealSlot}
                onChange={(e) =>
                  setMealSlot(
                    e.target.value as "breakfast" | "lunch" | "snack" | "dinner",
                  )
                }
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {MEAL_SLOTS.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-serving-text">Serving description</Label>
              <Input
                id="edit-serving-text"
                value={servingSize}
                onChange={(e) => setServingSize(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-name">Food / meal name</Label>
            <Input
              id="edit-name"
              placeholder="e.g., Dal & 2 Whole Wheat Rotis"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-kcal">Calories</Label>
              <Input
                id="edit-kcal"
                type="number"
                min="0"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-p">Protein (g)</Label>
              <Input
                id="edit-p"
                type="number"
                step="0.1"
                min="0"
                value={proteinG}
                onChange={(e) => setProteinG(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-c">Carbs (g)</Label>
              <Input
                id="edit-c"
                type="number"
                step="0.1"
                min="0"
                value={carbsG}
                onChange={(e) => setCarbsG(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-f">Fat (g)</Label>
              <Input
                id="edit-f"
                type="number"
                step="0.1"
                min="0"
                value={fatG}
                onChange={(e) => setFatG(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-prep">Preparation / schedule note (optional)</Label>
            <Input
              id="edit-prep"
              placeholder="e.g., cook with 1 tsp oil; pack for office lunch"
              value={preparationNote}
              onChange={(e) => setPreparationNote(e.target.value)}
            />
          </div>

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
              {saving ? (
                <>
                  <Loader2 className="animate-spin" />
                  Saving...
                </>
              ) : mode === "edit" ? (
                "Save changes"
              ) : (
                "Add to plan"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface SubstituteMealDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  originalItem: MealPlanItemRow | null;
  dietType: DietType;
  allergies: string[];
  saving: boolean;
  onSelectSubstitute: (replacement: FoodRecord, reason: string) => void;
}

export function SubstituteMealDialog({
  open,
  onOpenChange,
  originalItem,
  dietType,
  allergies,
  saving,
  onSelectSubstitute,
}: SubstituteMealDialogProps) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const lowerAllergies = useMemo(
    () => allergies.map((a) => a.toLowerCase()),
    [allergies],
  );

  const safeFoods = useMemo(
    () =>
      FOOD_DATABASE.filter((food) => {
        if (!isFoodCompatibleWithDiet(food, dietType)) return false;
        if (originalItem?.food_id && food.id === originalItem.food_id) return false;
        const hitsAllergy = food.allergens.some((allergen) =>
          lowerAllergies.some((userAllergy) =>
            allergen.toLowerCase().includes(userAllergy) ||
            userAllergy.includes(allergen.toLowerCase()),
          ),
        );
        return !hitsAllergy;
      }),
    [dietType, lowerAllergies, originalItem],
  );

  const recommended = useMemo(() => {
    if (!originalItem?.food_id) return [];
    const base = findFoodById(originalItem.food_id);
    if (!base) return [];
    return base.alternatives
      .map((id) => safeFoods.find((f) => f.id === id))
      .filter((item): item is FoodRecord => Boolean(item));
  }, [originalItem, safeFoods]);

  const filteredFoods = useMemo(() => {
    const recIds = new Set(recommended.map((r) => r.id));
    const q = query.trim().toLowerCase();
    return safeFoods.filter((food) => {
      if (!q && recIds.has(food.id)) return false;
      if (!q) return true;
      return (
        food.name.toLowerCase().includes(q) ||
        food.category.toLowerCase().includes(q) ||
        food.source.toLowerCase().includes(q)
      );
    });
  }, [query, recommended, safeFoods]);

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Substitute meal item</DialogTitle>
          <DialogDescription>
            {originalItem
              ? `Choose a ${dietType}-compatible replacement for ${originalItem.name}.`
              : "Choose an alternative from the verified food database."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Indian foods (e.g., paneer, dal, eggs, oats)..."
              className="pl-9"
            />
          </div>

          {recommended.length > 0 && !query.trim() && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Recommended alternatives
              </p>
              <div className="space-y-2">
                {recommended.map((food) => (
                  <button
                    key={food.id}
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      onSelectSubstitute(
                        food,
                        `Substituted ${originalItem?.name ?? "item"} with ${food.name} (${food.servingSize}) for ${dietType} compatibility.`,
                      )
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary/5 p-3 text-left transition-colors hover:bg-primary/10 cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <FoodThumbnail foodName={food.name} size="md" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {food.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {food.servingSize} ·{" "}
                          <span className="font-mono tabular-nums">
                            {food.calories} kcal · {food.proteinG}g P · {food.carbsG}g C ·{" "}
                            {food.fatG}g F
                          </span>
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
              Compatible food database ({filteredFoods.length})
            </p>
            {filteredFoods.length === 0 ? (
              <p className="rounded-lg border border-border px-4 py-6 text-center text-sm text-muted-foreground">
                No compatible food alternatives match your search.
              </p>
            ) : (
              <div className="space-y-2">
                {filteredFoods.map((food) => (
                  <button
                    key={food.id}
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      onSelectSubstitute(
                        food,
                        `Replaced ${originalItem?.name ?? "item"} manually from the verified food reference database.`,
                      )
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:bg-muted/50 cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <FoodThumbnail foodName={food.name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {food.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {food.servingSize}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                      {food.calories} kcal · {food.proteinG}g P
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
