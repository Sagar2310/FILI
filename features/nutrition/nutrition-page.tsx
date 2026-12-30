import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Calculator,
  CheckCircle2,
  Database,
  History,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Utensils,
  Search,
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
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import {
  ACTIVITY_LABELS,
  calculateNutritionTargets,
  GOAL_CALORIE_ADJUSTMENTS,
  GOAL_PROTEIN_G_PER_KG,
} from "@/lib/nutrition/calculator";
import { kgToLbs, lbsToKg } from "@/lib/onboarding/validation";
import {
  FOOD_DATABASE,
  findFoodById,
  isFoodCompatibleWithDiet,
  type FoodCategory,
  type FoodRecord,
} from "@/lib/nutrition/food-database";
import type {
  GenerateMealPlanRequest,
  GeneratedMealPlan,
} from "@/lib/nutrition/schema";
import {
  accountService,
  type AccountSnapshot,
} from "@/services/account.service";
import {
  nutritionService,
  type HydratedMealDay,
  type HydratedMealPlan,
  type MealItemDraft,
  type MealPlanItemRow,
  type MealSubstitutionRow,
} from "@/services/nutrition.service";
import {
  EditMealItemDialog,
  GenerateMealPlanDialog,
  OverwriteMealPlanConfirmDialog,
  SubstituteMealDialog,
} from "@/features/nutrition/nutrition-dialogs";
import type { DailyActivityLevel, DietType, Gender } from "@/types/database";
import { cn } from "@/lib/utils";

const MEAL_SLOTS: Array<{
  id: "breakfast" | "lunch" | "snack" | "dinner";
  label: string;
}> = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "snack", label: "Snacks" },
  { id: "dinner", label: "Dinner" },
];

function formatLabel(value: string): string {
  return value
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function buildFoodItem(
  planDayId: string,
  slot: "breakfast" | "lunch" | "snack" | "dinner",
  foodId: string,
  multiplier: number,
  order: number,
  selectionReason: string,
  preparationNote: string,
): MealPlanItemRow {
  const food = findFoodById(foodId);
  const now = new Date().toISOString();
  if (!food) {
    throw new Error(`Missing reference food ${foodId}`);
  }
  return {
    id: `preview-item-${planDayId}-${slot}-${order}`,
    plan_day_id: planDayId,
    user_id: "preview",
    meal_slot: slot,
    item_order: order,
    food_id: food.id,
    name: food.name,
    serving_size:
      multiplier === 1 ? food.servingSize : `${multiplier}× (${food.servingSize})`,
    calories: Math.round(food.calories * multiplier),
    protein_g: Math.round(food.proteinG * multiplier * 10) / 10,
    carbs_g: Math.round(food.carbsG * multiplier * 10) / 10,
    fat_g: Math.round(food.fatG * multiplier * 10) / 10,
    source: food.source,
    selection_reason: selectionReason,
    alternatives: food.alternatives,
    preparation_note: preparationNote,
    created_at: now,
    updated_at: now,
  };
}

function buildSampleMealPlan(): HydratedMealPlan {
  const now = new Date().toISOString();
  const planId = "sample-indian-meal-plan";
  const dayId = "sample-meal-day-mon";

  const items: MealPlanItemRow[] = [
    buildFoodItem(
      dayId,
      "breakfast",
      "rolled-oats",
      1,
      1,
      "Steady complex carbohydrates and fiber for morning energy.",
      "Cook with toned milk or water in 5 minutes.",
    ),
    buildFoodItem(
      dayId,
      "breakfast",
      "toned-milk",
      1,
      2,
      "Affordable everyday protein and calcium source.",
      "Combine with oats for quick prep.",
    ),
    buildFoodItem(
      dayId,
      "breakfast",
      "banana-medium",
      1,
      3,
      "Easy natural sweetness and quick pre-workout potassium.",
      "Slice over warm oats.",
    ),
    buildFoodItem(
      dayId,
      "lunch",
      "whole-wheat-roti",
      2,
      4,
      "Everyday Indian staple providing sustained energy.",
      "Serve warm with dal and sabzi.",
    ),
    buildFoodItem(
      dayId,
      "lunch",
      "dal-cooked",
      1,
      5,
      "Budget-friendly vegetarian protein and iron staple.",
      "Light jeera tadka with minimal oil.",
    ),
    buildFoodItem(
      dayId,
      "lunch",
      "plain-curd",
      1,
      6,
      "Supports digestion and adds protein to the meal.",
      "Serve chilled alongside lunch.",
    ),
    buildFoodItem(
      dayId,
      "lunch",
      "mixed-sabzi",
      1,
      7,
      "Adds fiber and seasonal micronutrients.",
      "Lightly sautéed with home spices.",
    ),
    buildFoodItem(
      dayId,
      "snack",
      "roasted-chana",
      1,
      8,
      "Portable, inexpensive evening protein crunch.",
      "Easy to carry in office bag.",
    ),
    buildFoodItem(
      dayId,
      "snack",
      "apple-medium",
      1,
      9,
      "Hydrating, low-calorie fruit snack between lunch and dinner.",
      "Enjoy whole mid-afternoon.",
    ),
    buildFoodItem(
      dayId,
      "dinner",
      "cooked-white-rice",
      1,
      10,
      "Easy-to-digest evening carbohydrate portion.",
      "Pair with protein and vegetables.",
    ),
    buildFoodItem(
      dayId,
      "dinner",
      "rajma-cooked",
      1,
      11,
      "Classic North Indian legume pairing for complete amino acids with rice.",
      "Batch-cook once for 2–3 dinners.",
    ),
    buildFoodItem(
      dayId,
      "dinner",
      "paneer-low-fat",
      1,
      12,
      "High-protein vegetarian dinner anchor.",
      "Lightly grilled with turmeric and pepper.",
    ),
    buildFoodItem(
      dayId,
      "dinner",
      "cucumber-tomato-salad",
      1,
      13,
      "Fresh volume and fiber with very few calories.",
      "Top with lemon juice and black salt.",
    ),
  ];

  return {
    id: planId,
    user_id: "preview",
    name: "Sample Balanced Indian Day",
    scope: "daily",
    diet_type: "vegetarian",
    calorie_target: 1850,
    protein_target_g: 85,
    carbs_target_g: 235,
    fat_target_g: 52,
    summary:
      "Preview template built directly from verified IFCT 2017 & USDA FoodData Central household portions. Customize any item or generate an AI plan for your profile.",
    nutrition_guidance:
      "Estimates only — adjust servings based on appetite, activity, and progress. This guidance is general nutrition education, not medical advice.",
    status: "active",
    generated_by: "manual",
    created_at: now,
    updated_at: now,
    days: [
      {
        id: dayId,
        plan_id: planId,
        user_id: "preview",
        day_order: 1,
        day_label: "Mon",
        title: "Homestyle Vegetarian Day",
        nutrition_note:
          "Built around affordable everyday staples: oats, roti, dal, curd, rajma, low-fat paneer, fruits, and vegetables.",
        created_at: now,
        items,
      },
    ],
  };
}

function mapGeneratedToLocalPlan(
  generated: GeneratedMealPlan,
  request: GenerateMealPlanRequest,
): HydratedMealPlan {
  const now = new Date().toISOString();
  const planId = `preview-meal-plan-${Date.now()}`;
  return {
    id: planId,
    user_id: "preview",
    name: generated.name,
    scope: generated.scope,
    diet_type: request.dietType,
    calorie_target: request.calorieTarget,
    protein_target_g: request.proteinTargetG,
    carbs_target_g: request.carbsTargetG,
    fat_target_g: request.fatTargetG,
    summary: generated.summary,
    nutrition_guidance: generated.nutritionGuidance,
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
        nutrition_note: day.nutritionNote,
        created_at: now,
        items: day.items.map((item, idx) => ({
          id: `${dayId}-item-${idx + 1}`,
          plan_day_id: dayId,
          user_id: "preview",
          meal_slot: item.mealSlot,
          item_order: idx + 1,
          food_id: item.foodId ?? null,
          name: item.name,
          serving_size: item.servingSize,
          calories: Math.round(item.calories),
          protein_g: Math.round(item.proteinG * 10) / 10,
          carbs_g: Math.round(item.carbsG * 10) / 10,
          fat_g: Math.round(item.fatG * 10) / 10,
          source: item.source,
          selection_reason: item.selectionReason,
          alternatives: item.alternatives,
          preparation_note: item.preparationNote,
          created_at: now,
          updated_at: now,
        })),
      };
    }),
  };
}

export default function NutritionPage() {
  const { user, isConfigured } = useAuth();
  const isLive = Boolean(user && isConfigured);

  const [mainTab, setMainTab] = useState("plan");
  const [account, setAccount] = useState<AccountSnapshot | null>(null);
  const [plan, setPlan] = useState<HydratedMealPlan | null>(() =>
    isLive ? null : buildSampleMealPlan(),
  );
  const [substitutions, setSubstitutions] = useState<MealSubstitutionRow[]>([]);
  const [activeDayId, setActiveDayId] = useState<string>(
    () => (isLive ? "" : "sample-meal-day-mon"),
  );
  const [loading, setLoading] = useState(isLive);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Calculator & targets state (no hardcoded fake body metrics for new accounts)
  const [calcAge, setCalcAge] = useState("");
  const [calcGender, setCalcGender] = useState<Gender>("prefer-not-to-say");
  const [calcHeightCm, setCalcHeightCm] = useState("");
  const [calcWeightKg, setCalcWeightKg] = useState("");
  const [calcActivity, setCalcActivity] =
    useState<DailyActivityLevel>("lightly-active");
  const [calcGoal, setCalcGoal] = useState("general-fitness");
  const [calcProteinPerKg, setCalcProteinPerKg] = useState("1.4");
  const [calcFatPercent, setCalcFatPercent] = useState("25");
  const [calcAdjustment, setCalcAdjustment] = useState("0");

  // Saved/editable target override state
  const [calorieTarget, setCalorieTarget] = useState(1850);
  const [proteinTargetG, setProteinTargetG] = useState(95);
  const [carbsTargetG, setCarbsTargetG] = useState(235);
  const [fatTargetG, setFatTargetG] = useState(52);
  const [hasSavedTargets, setHasSavedTargets] = useState(false);
  const [savingTargets, setSavingTargets] = useState(false);

  // Preferences state
  const [dietType, setDietType] = useState<DietType>("vegetarian");
  const [allergiesText, setAllergiesText] = useState("");
  const [restrictionsText, setRestrictionsText] = useState("");
  const [foodPreferences, setFoodPreferences] = useState("");
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Dialogs state
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<{
    plan: GeneratedMealPlan;
    request: GenerateMealPlanRequest;
  } | null>(null);
  const [overwriteOpen, setOverwriteOpen] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);

  const [editDialogState, setEditDialogState] = useState<{
    open: boolean;
    mode: "add" | "edit";
    slot: "breakfast" | "lunch" | "snack" | "dinner";
    item: MealPlanItemRow | null;
  }>({ open: false, mode: "add", slot: "breakfast", item: null });
  const [savingItem, setSavingItem] = useState(false);

  const [substituteTarget, setSubstituteTarget] =
    useState<MealPlanItemRow | null>(null);
  const [savingSub, setSavingSub] = useState(false);
  const [loggingItemId, setLoggingItemId] = useState<string | null>(null);

  // Food database filters
  const [dbQuery, setDbQuery] = useState("");
  const [dbDietFilter, setDbDietFilter] = useState<"all" | DietType>("all");
  const [dbCategoryFilter, setDbCategoryFilter] = useState<"all" | FoodCategory>(
    "all",
  );

  const unitSystem = isLive
    ? account?.preferences?.unit_system ?? "metric"
    : "metric";
  const isImperial = unitSystem === "imperial";

  const heightDisplayValue = useMemo(() => {
    const cm = Number(calcHeightCm);
    if (!calcHeightCm || !Number.isFinite(cm) || cm <= 0) return "";
    return isImperial ? String(Math.round((cm / 2.54) * 10) / 10) : calcHeightCm;
  }, [calcHeightCm, isImperial]);

  const weightDisplayValue = useMemo(() => {
    const kg = Number(calcWeightKg);
    if (!calcWeightKg || !Number.isFinite(kg) || kg <= 0) return "";
    return isImperial ? String(kgToLbs(kg)) : calcWeightKg;
  }, [calcWeightKg, isImperial]);

  const estimate = useMemo(
    () =>
      calculateNutritionTargets({
        ageYears: Number(calcAge) || null,
        gender: calcGender,
        heightCm: Number(calcHeightCm) || null,
        weightKg: Number(calcWeightKg) || null,
        activityLevel: calcActivity,
        goalFocus: calcGoal,
        proteinGramsPerKg: Number(calcProteinPerKg) || undefined,
        fatPercentOfCalories: Number(calcFatPercent) || undefined,
        customCalorieAdjustment: Number(calcAdjustment) || 0,
      }),
    [
      calcActivity,
      calcAdjustment,
      calcAge,
      calcFatPercent,
      calcGender,
      calcGoal,
      calcHeightCm,
      calcProteinPerKg,
      calcWeightKg,
    ],
  );

  const loadLiveState = useCallback(async () => {
    if (!isLive) {
      const sample = buildSampleMealPlan();
      setPlan(sample);
      setActiveDayId(sample.days[0].id);
      setAccount(null);
      setSubstitutions([]);
      setLoading(false);
      setLoadError(null);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const [snapshot, savedTargets, activePlan, subs] = await Promise.all([
        accountService.getSnapshot(),
        nutritionService.loadTargets(),
        nutritionService.loadActivePlan(),
        nutritionService.loadSubstitutions(),
      ]);

      setAccount(snapshot);
      setSubstitutions(subs);

      // Prefill calculator from profile
      const profile = snapshot.profile;
      const lifestyle = snapshot.lifestyle;
      const prefs = snapshot.nutritionPreferences;

      if (profile?.age_years) setCalcAge(String(profile.age_years));
      if (profile?.gender) setCalcGender(profile.gender);
      if (profile?.height_cm) setCalcHeightCm(String(profile.height_cm));
      if (profile?.weight_kg) setCalcWeightKg(String(profile.weight_kg));
      if (lifestyle?.daily_activity_level) {
        setCalcActivity(lifestyle.daily_activity_level);
      }
      if (profile?.goal_focus) {
        setCalcGoal(profile.goal_focus);
        setCalcAdjustment(String(GOAL_CALORIE_ADJUSTMENTS[profile.goal_focus] ?? 0));
        setCalcProteinPerKg(String(GOAL_PROTEIN_G_PER_KG[profile.goal_focus] ?? 1.4));
      }

      if (prefs?.diet_type) setDietType(prefs.diet_type);
      setAllergiesText((prefs?.food_allergies ?? []).join(", "));
      setRestrictionsText((prefs?.dietary_restrictions ?? []).join(", "));
      setFoodPreferences(prefs?.food_preferences ?? "");

      if (savedTargets?.calorie_target) {
        setCalorieTarget(savedTargets.calorie_target);
        setProteinTargetG(savedTargets.protein_target_g ?? 95);
        setCarbsTargetG(savedTargets.carbs_target_g ?? 220);
        setFatTargetG(savedTargets.fat_target_g ?? 55);
        setHasSavedTargets(true);
      } else {
        setHasSavedTargets(false);
        const computed = calculateNutritionTargets({
          ageYears: profile?.age_years ?? null,
          gender: profile?.gender ?? null,
          heightCm: profile?.height_cm ?? null,
          weightKg: profile?.weight_kg ?? null,
          activityLevel: lifestyle?.daily_activity_level ?? null,
          goalFocus: profile?.goal_focus ?? null,
        });
        if (
          computed.hasCompleteInputs &&
          computed.calorieTarget != null &&
          computed.proteinTargetG != null &&
          computed.carbsTargetG != null &&
          computed.fatTargetG != null
        ) {
          setCalorieTarget(computed.calorieTarget);
          setProteinTargetG(computed.proteinTargetG);
          setCarbsTargetG(computed.carbsTargetG);
          setFatTargetG(computed.fatTargetG);
        }
      }

      setPlan(activePlan);
      setActiveDayId(activePlan?.days[0]?.id ?? "");
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Could not load your nutrition planner right now.",
      );
    } finally {
      setLoading(false);
    }
  }, [isLive]);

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

  const applyEstimateToTargets = () => {
    if (
      !estimate.hasCompleteInputs ||
      estimate.calorieTarget == null ||
      estimate.proteinTargetG == null ||
      estimate.carbsTargetG == null ||
      estimate.fatTargetG == null
    ) {
      setActionError("Enter your age, height, and weight to calculate an estimate.");
      return;
    }
    setCalorieTarget(estimate.calorieTarget);
    setProteinTargetG(estimate.proteinTargetG);
    setCarbsTargetG(estimate.carbsTargetG);
    setFatTargetG(estimate.fatTargetG);
    showTransientSuccess(
      "Applied calculated estimates to your editable targets. Save targets to keep them.",
    );
  };

  const handleSaveTargets = async () => {
    setActionError(null);
    if (!isLive) {
      setHasSavedTargets(true);
      showTransientSuccess(
        "Targets updated in local preview memory.",
      );
      return;
    }
    setSavingTargets(true);
    try {
      await nutritionService.saveTargets({
        calorie_target: calorieTarget,
        protein_target_g: proteinTargetG,
        carbs_target_g: carbsTargetG,
        fat_target_g: fatTargetG,
      });
      setHasSavedTargets(true);
      showTransientSuccess(
        "Estimated daily nutrition targets saved and synced to your dashboard.",
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not save targets.",
      );
    } finally {
      setSavingTargets(false);
    }
  };

  const handleSavePreferences = async () => {
    setActionError(null);
    if (!isLive) {
      showTransientSuccess(
        "Dietary preferences updated in local preview memory.",
      );
      return;
    }
    setSavingPrefs(true);
    try {
      await nutritionService.saveNutritionPreferences({
        diet_type: dietType,
        food_allergies: allergiesText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        dietary_restrictions: restrictionsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        food_preferences: foodPreferences,
      });
      showTransientSuccess("Food preferences saved.");
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not save preferences.",
      );
    } finally {
      setSavingPrefs(false);
    }
  };

  const commitDraftPlan = async (
    draft: GeneratedMealPlan,
    request: GenerateMealPlanRequest,
    archiveExisting: boolean,
  ) => {
    setActionError(null);
    if (!isLive) {
      const localPlan: HydratedMealPlan = {
        ...mapGeneratedToLocalPlan(draft, request),
        food_allergies: request.foodAllergies ?? [],
      };
      setPlan(localPlan);
      setActiveDayId(localPlan.days[0]?.id ?? "");
      if (request.foodAllergies?.length) {
        const merged = Array.from(
          new Set([
            ...allergiesText.split(",").map((s) => s.trim()).filter(Boolean),
            ...request.foodAllergies,
          ]),
        );
        setAllergiesText(merged.join(", "));
      }
      setOverwriteOpen(false);
      setPendingDraft(null);
      showTransientSuccess("Generated meal plan loaded in preview memory.");
      return;
    }

    setSavingPlan(true);
    try {
      const saved = await nutritionService.saveGeneratedPlan(
        draft,
        request,
        archiveExisting,
      );
      setPlan(saved);
      setActiveDayId(saved.days[0]?.id ?? "");
      if (request.foodAllergies?.length) {
        const merged = Array.from(
          new Set([
            ...allergiesText.split(",").map((s) => s.trim()).filter(Boolean),
            ...request.foodAllergies,
          ]),
        );
        setAllergiesText(merged.join(", "));
        setAccount((prev) =>
          prev
            ? {
                ...prev,
                nutritionPreferences: prev.nutritionPreferences
                  ? {
                      ...prev.nutritionPreferences,
                      food_allergies: merged,
                    }
                  : prev.nutritionPreferences,
              }
            : prev,
        );
      }
      setOverwriteOpen(false);
      setPendingDraft(null);
      showTransientSuccess("Your new meal plan has been saved.");
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not save meal plan.",
      );
    } finally {
      setSavingPlan(false);
    }
  };

  const handlePlanGenerated = (
    draft: GeneratedMealPlan,
    request: GenerateMealPlanRequest,
  ) => {
    if (plan) {
      setPendingDraft({ plan: draft, request });
      setOverwriteOpen(true);
      return;
    }
    void commitDraftPlan(draft, request, false);
  };

  const activeDay: HydratedMealDay | null = useMemo(() => {
    if (!plan || plan.days.length === 0) return null;
    return plan.days.find((d) => d.id === activeDayId) ?? plan.days[0];
  }, [activeDayId, plan]);

  const dayTotals = useMemo(() => {
    const items = activeDay?.items ?? [];
    return items.reduce(
      (acc, item) => ({
        calories: acc.calories + item.calories,
        proteinG: Math.round((acc.proteinG + item.protein_g) * 10) / 10,
        carbsG: Math.round((acc.carbsG + item.carbs_g) * 10) / 10,
        fatG: Math.round((acc.fatG + item.fat_g) * 10) / 10,
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
    );
  }, [activeDay]);

  const handleSaveMealItem = async (draft: MealItemDraft) => {
    if (!activeDay) return;
    setActionError(null);

    if (!isLive) {
      const now = new Date().toISOString();
      if (editDialogState.mode === "edit" && editDialogState.item) {
        const targetId = editDialogState.item.id;
        setPlan((prev) =>
          prev
            ? {
                ...prev,
                days: prev.days.map((day) => ({
                  ...day,
                  items: day.items.map((item) =>
                    item.id === targetId
                      ? { ...item, ...draft, updated_at: now }
                      : item,
                  ),
                })),
              }
            : prev,
        );
      } else {
        const newItem: MealPlanItemRow = {
          id: `preview-item-${Date.now()}`,
          plan_day_id: activeDay.id,
          user_id: "preview",
          item_order: activeDay.items.length + 1,
          ...draft,
          created_at: now,
          updated_at: now,
        };
        setPlan((prev) =>
          prev
            ? {
                ...prev,
                days: prev.days.map((day) =>
                  day.id === activeDay.id
                    ? { ...day, items: [...day.items, newItem] }
                    : day,
                ),
              }
            : prev,
        );
      }
      setEditDialogState((prev) => ({ ...prev, open: false }));
      showTransientSuccess("Meal plan updated in local preview memory.");
      return;
    }

    setSavingItem(true);
    try {
      if (editDialogState.mode === "edit" && editDialogState.item) {
        const updated = await nutritionService.updateMealItem(
          editDialogState.item.id,
          draft,
        );
        setPlan((prev) =>
          prev
            ? {
                ...prev,
                days: prev.days.map((day) => ({
                  ...day,
                  items: day.items.map((item) =>
                    item.id === updated.id ? updated : item,
                  ),
                })),
              }
            : prev,
        );
      } else {
        const created = await nutritionService.addMealItem(
          activeDay.id,
          draft,
          activeDay.items.length + 1,
        );
        setPlan((prev) =>
          prev
            ? {
                ...prev,
                days: prev.days.map((day) =>
                  day.id === activeDay.id
                    ? { ...day, items: [...day.items, created] }
                    : day,
                ),
              }
            : prev,
        );
      }
      setEditDialogState((prev) => ({ ...prev, open: false }));
      showTransientSuccess(
        editDialogState.mode === "edit" ? "Meal item updated." : "Meal item added.",
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not save meal item.",
      );
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteMealItem = async (item: MealPlanItemRow) => {
    setActionError(null);
    if (!isLive) {
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              days: prev.days.map((day) => ({
                ...day,
                items: day.items.filter((row) => row.id !== item.id),
              })),
            }
          : prev,
      );
      return;
    }

    try {
      await nutritionService.deleteMealItem(item.id);
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              days: prev.days.map((day) => ({
                ...day,
                items: day.items.filter((row) => row.id !== item.id),
              })),
            }
          : prev,
      );
      showTransientSuccess(`Removed ${item.name} from your plan.`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not remove meal item.",
      );
    }
  };

  const handleSubstitute = async (replacement: FoodRecord, reason: string) => {
    if (!substituteTarget) return;
    setActionError(null);

    if (!isLive) {
      const now = new Date().toISOString();
      const localSub: MealSubstitutionRow = {
        id: `preview-sub-${Date.now()}`,
        user_id: "preview",
        plan_item_id: substituteTarget.id,
        original_name: substituteTarget.name,
        substitute_name: replacement.name,
        reason,
        calories: replacement.calories,
        protein_g: replacement.proteinG,
        carbs_g: replacement.carbsG,
        fat_g: replacement.fatG,
        created_at: now,
      };
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              days: prev.days.map((day) => ({
                ...day,
                items: day.items.map((item) =>
                  item.id !== substituteTarget.id
                    ? item
                    : {
                        ...item,
                        food_id: replacement.id,
                        name: replacement.name,
                        serving_size: replacement.servingSize,
                        calories: replacement.calories,
                        protein_g: replacement.proteinG,
                        carbs_g: replacement.carbsG,
                        fat_g: replacement.fatG,
                        source: replacement.source,
                        selection_reason: reason,
                        alternatives: replacement.alternatives,
                        updated_at: now,
                      },
                ),
              })),
            }
          : prev,
      );
      setSubstitutions((prev) => [localSub, ...prev]);
      setSubstituteTarget(null);
      showTransientSuccess(
        `Swapped ${substituteTarget.name} for ${replacement.name} in preview.`,
      );
      return;
    }

    setSavingSub(true);
    try {
      const { updatedItem, substitution } =
        await nutritionService.substituteMealItem(
          substituteTarget,
          replacement,
          reason,
        );
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              days: prev.days.map((day) => ({
                ...day,
                items: day.items.map((item) =>
                  item.id === updatedItem.id ? updatedItem : item,
                ),
              })),
            }
          : prev,
      );
      setSubstitutions((prev) => [substitution, ...prev]);
      setSubstituteTarget(null);
      showTransientSuccess(`Substituted with ${replacement.name}.`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not save substitution.",
      );
    } finally {
      setSavingSub(false);
    }
  };

  const handleLogToday = async (item: MealPlanItemRow) => {
    if (!isLive) {
      showTransientSuccess(
        `Preview mode: connect Supabase to log ${item.name} into today's tracker.`,
      );
      return;
    }
    setLoggingItemId(item.id);
    setActionError(null);
    try {
      await nutritionService.logPlannedItemToTracker(item);
      showTransientSuccess(`Logged ${item.name} to today's meal tracker.`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not log meal today.",
      );
    } finally {
      setLoggingItemId(null);
    }
  };

  const parsedAllergies = useMemo(() => {
    const profileAllergies = allergiesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const savedProfileAllergies = account?.nutritionPreferences?.food_allergies ?? [];
    const planAllergies = plan?.food_allergies ?? [];
    const seen = new Set<string>();
    const merged: string[] = [];
    for (const item of [
      ...profileAllergies,
      ...savedProfileAllergies,
      ...planAllergies,
    ]) {
      const trimmed = item.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(trimmed);
      }
    }
    return merged;
  }, [account?.nutritionPreferences?.food_allergies, allergiesText, plan?.food_allergies]);

  const filteredFoodDb = useMemo(() => {
    const q = dbQuery.trim().toLowerCase();
    return FOOD_DATABASE.filter((food) => {
      if (dbDietFilter !== "all" && !isFoodCompatibleWithDiet(food, dbDietFilter)) {
        return false;
      }
      if (dbCategoryFilter !== "all" && food.category !== dbCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        food.name.toLowerCase().includes(q) ||
        food.category.toLowerCase().includes(q) ||
        food.source.toLowerCase().includes(q)
      );
    });
  }, [dbCategoryFilter, dbDietFilter, dbQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Diet Planner
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Estimated calorie &amp; macro targets, Indian-friendly editable meal plans,
            and reference nutrition data.
          </p>
        </div>

        <Button onClick={() => setGeneratorOpen(true)} disabled={loading}>
          {plan ? <RefreshCw /> : <Sparkles />}
          {plan ? "Regenerate AI Plan" : "Generate AI Plan"}
        </Button>
      </div>

      {!isLive && (
        <PreviewNotice description="Previewing a sample Indian vegetarian template built from verified IFCT 2017 & USDA FoodData Central portions. Sign in with Supabase configured to save targets, meal plans, edits, and substitutions." />
      )}

      <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/35 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          <span className="font-medium text-foreground">Estimates &amp; guidance:</span>{" "}
          Calorie, macro, and meal values are estimated starting points derived from
          Mifflin-St Jeor equations and reference food tables (IFCT 2017 &amp; USDA
          FoodData Central). They are not medical prescriptions — adjust freely as your
          needs evolve.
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
        <TabsList className="flex-wrap">
          <TabsTrigger value="plan">
            <Utensils className="mr-1.5 h-3.5 w-3.5" />
            Meal Plan
          </TabsTrigger>
          <TabsTrigger value="database">
            <Database className="mr-1.5 h-3.5 w-3.5" />
            Food Database
          </TabsTrigger>
          <TabsTrigger value="targets">
            <Calculator className="mr-1.5 h-3.5 w-3.5" />
            Targets &amp; Preferences
          </TabsTrigger>
          <TabsTrigger value="substitutions">
            <History className="mr-1.5 h-3.5 w-3.5" />
            Substitutions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="plan" className="space-y-6">
          {loading ? (
            <Card>
              <CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading your nutrition planner...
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
                    No active meal plan yet
                  </h2>
                  <p className="max-w-md text-sm text-muted-foreground">
                    Generate a daily or weekly meal plan tailored to your{" "}
                    {formatLabel(dietType)} preferences, estimated targets (
                    {calorieTarget} kcal), and schedule.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button onClick={() => setGeneratorOpen(true)}>
                    <Sparkles />
                    Generate AI meal plan
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setMainTab("targets")}
                  >
                    <Calculator />
                    Review target calculator
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: "Calories (planned)",
                    value: Math.round(dayTotals.calories),
                    target: calorieTarget,
                    unit: "kcal",
                  },
                  {
                    label: "Protein (planned)",
                    value: dayTotals.proteinG,
                    target: proteinTargetG,
                    unit: "g",
                  },
                  {
                    label: "Carbohydrates (planned)",
                    value: dayTotals.carbsG,
                    target: carbsTargetG,
                    unit: "g",
                  },
                  {
                    label: "Fat (planned)",
                    value: dayTotals.fatG,
                    target: fatTargetG,
                    unit: "g",
                  },
                ].map((macro) => {
                  const pct = Math.min(
                    100,
                    Math.round((macro.value / Math.max(1, macro.target)) * 100),
                  );
                  return (
                    <Card key={macro.label}>
                      <CardHeader className="pb-2">
                        <CardDescription>{macro.label}</CardDescription>
                        <CardTitle className="font-mono text-2xl tabular-nums">
                          {macro.value}
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            / {macro.target} {macro.unit} est.
                          </span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <Card>
                <CardHeader className="gap-2 pb-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <CardTitle className="text-xl">{plan.name}</CardTitle>
                    <p className="font-mono text-xs tabular-nums text-muted-foreground">
                      {formatLabel(plan.scope)} · {formatLabel(plan.diet_type)} ·{" "}
                      {plan.days.length}{" "}
                      {plan.days.length === 1 ? "day" : "days"}
                    </p>
                  </div>
                  <CardDescription className="max-w-3xl leading-relaxed">
                    {plan.summary}
                  </CardDescription>
                  <p className="text-xs text-muted-foreground">
                    {plan.nutrition_guidance}
                  </p>
                </CardHeader>
              </Card>

              {plan.days.length > 1 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                  {plan.days.map((day) => {
                    const selected = activeDay?.id === day.id;
                    const totalKcal = day.items.reduce(
                      (sum, i) => sum + i.calories,
                      0,
                    );
                    return (
                      <button
                        key={day.id}
                        type="button"
                        title={`${day.day_label} — ${day.title}`}
                        onClick={() => setActiveDayId(day.id)}
                        className={cn(
                          "flex w-full min-w-0 flex-col items-start overflow-hidden rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer",
                          selected
                            ? "border-primary bg-primary/8 text-foreground"
                            : "border-border bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground",
                        )}
                      >
                        <span className="whitespace-nowrap text-xs font-semibold">
                          {day.day_label}
                        </span>
                        <span className="mt-0.5 block w-full truncate text-[11px] leading-snug opacity-85">
                          {day.title}
                        </span>
                        <span className="mt-1 whitespace-nowrap font-mono text-[10px] tabular-nums opacity-75">
                          {Math.round(totalKcal)} kcal
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeDay && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-foreground">
                        {activeDay.day_label} — {activeDay.title}
                      </h2>
                      {activeDay.nutrition_note && (
                        <p className="text-xs text-muted-foreground">
                          {activeDay.nutrition_note}
                        </p>
                      )}
                    </div>
                  </div>

                  {MEAL_SLOTS.map((slot) => {
                    const slotItems = activeDay.items.filter(
                      (item) => item.meal_slot === slot.id,
                    );
                    const slotKcal = slotItems.reduce(
                      (sum, item) => sum + item.calories,
                      0,
                    );
                    return (
                      <Card key={slot.id}>
                        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0 border-b border-border py-4">
                          <div>
                            <CardTitle className="text-base">{slot.label}</CardTitle>
                            <CardDescription className="font-mono text-xs tabular-nums">
                              {Math.round(slotKcal)} kcal · {slotItems.length}{" "}
                              {slotItems.length === 1 ? "item" : "items"}
                            </CardDescription>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setEditDialogState({
                                open: true,
                                mode: "add",
                                slot: slot.id,
                                item: null,
                              })
                            }
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add item
                          </Button>
                        </CardHeader>
                        <CardContent className="pt-2">
                          {slotItems.length === 0 ? (
                            <p className="py-6 text-center text-xs text-muted-foreground">
                              No items scheduled for {slot.label.toLowerCase()}. Click
                              &ldquo;Add item&rdquo; to customize this meal.
                            </p>
                          ) : (
                            <div className="divide-y divide-border">
                              {slotItems.map((item) => (
                                <div
                                  key={item.id}
                                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-start sm:justify-between"
                                >
                                  <div className="flex min-w-0 items-start gap-3">
                                    <FoodThumbnail
                                      foodName={item.name}
                                      size="md"
                                      className="sm:h-14 sm:w-14"
                                    />
                                    <div className="min-w-0 space-y-1">
                                      <p className="font-medium text-foreground">
                                        {item.name}
                                      </p>
                                      <p className="text-xs text-muted-foreground">
                                        {item.serving_size}
                                      </p>
                                      {item.selection_reason && (
                                        <p className="text-xs text-foreground/80">
                                          {item.selection_reason}
                                        </p>
                                      )}
                                      {item.preparation_note && (
                                        <p className="text-xs text-muted-foreground">
                                          Prep: {item.preparation_note}
                                        </p>
                                      )}
                                      <p className="text-[11px] text-muted-foreground">
                                        Source: {item.source}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-3 sm:shrink-0 sm:flex-col sm:items-end">
                                    <p className="font-mono text-xs tabular-nums text-foreground">
                                      {Math.round(item.calories)} kcal ·{" "}
                                      {item.protein_g}g P · {item.carbs_g}g C ·{" "}
                                      {item.fat_g}g F
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1">
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        disabled={loggingItemId === item.id}
                                        onClick={() => void handleLogToday(item)}
                                      >
                                        {loggingItemId === item.id ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                          <CheckCircle2 className="h-3.5 w-3.5" />
                                        )}
                                        Log
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        aria-label={`Substitute ${item.name}`}
                                        onClick={() => setSubstituteTarget(item)}
                                      >
                                        <ArrowLeftRight className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        aria-label={`Edit ${item.name}`}
                                        onClick={() =>
                                          setEditDialogState({
                                            open: true,
                                            mode: "edit",
                                            slot: item.meal_slot,
                                            item,
                                          })
                                        }
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        aria-label={`Remove ${item.name}`}
                                        onClick={() =>
                                          void handleDeleteMealItem(item)
                                        }
                                      >
                                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="database" className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_170px_160px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={dbQuery}
                onChange={(e) => setDbQuery(e.target.value)}
                placeholder="Search roti, dal, paneer, eggs, fish, oats..."
                className="pl-9"
              />
            </div>
            <select
              aria-label="Filter by diet"
              value={dbDietFilter}
              onChange={(e) =>
                setDbDietFilter(e.target.value as "all" | DietType)
              }
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All diets</option>
              <option value="vegetarian">Vegetarian</option>
              <option value="vegan">Vegan</option>
              <option value="eggetarian">Eggetarian</option>
              <option value="non-vegetarian">Non-vegetarian</option>
            </select>
            <select
              aria-label="Filter by category"
              value={dbCategoryFilter}
              onChange={(e) =>
                setDbCategoryFilter(e.target.value as "all" | FoodCategory)
              }
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All categories</option>
              <option value="grain">Grains &amp; staples</option>
              <option value="legume">Legumes &amp; dals</option>
              <option value="dairy">Dairy</option>
              <option value="protein">Protein staples</option>
              <option value="fruit">Fruits</option>
              <option value="vegetable">Vegetables</option>
              <option value="snack">Snacks</option>
            </select>
          </div>

          <Card>
            <CardContent className="pt-2">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                      <th className="py-3 pr-4">Food &amp; serving size</th>
                      <th className="py-3 pr-4 text-right">kcal</th>
                      <th className="py-3 pr-4 text-right">Protein</th>
                      <th className="py-3 pr-4 text-right">Carbs</th>
                      <th className="py-3 pr-4 text-right">Fat</th>
                      <th className="py-3">Reference source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredFoodDb.map((food) => (
                      <tr key={food.id} className="hover:bg-muted/35">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3">
                            <FoodThumbnail foodName={food.name} size="sm" />
                            <div className="min-w-0">
                              <p className="font-medium text-foreground">
                                {food.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {food.servingSize} · {formatLabel(food.category)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-foreground">
                          {food.calories}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-foreground">
                          {food.proteinG} g
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-muted-foreground">
                          {food.carbsG} g
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-muted-foreground">
                          {food.fatG} g
                        </td>
                        <td className="py-3 text-xs text-muted-foreground">
                          {food.source}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filteredFoodDb.length === 0 && (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No reference foods match your filters.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="targets" className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Calorie &amp; Macro Target Calculator
              </CardTitle>
              <CardDescription>
                Validated Mifflin-St Jeor equation with configurable goal and macro
                rules. All values are estimated starting points.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="calc-age">Age</Label>
                  <Input
                    id="calc-age"
                    type="number"
                    min="14"
                    max="100"
                    placeholder="Years"
                    value={calcAge}
                    onChange={(e) => setCalcAge(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="calc-height">
                    {isImperial ? "Height (in)" : "Height (cm)"}
                  </Label>
                  <Input
                    id="calc-height"
                    type="number"
                    step={isImperial ? "0.5" : "1"}
                    min={isImperial ? "47" : "120"}
                    max={isImperial ? "90" : "230"}
                    placeholder={isImperial ? "e.g., 67" : "e.g., 170"}
                    value={heightDisplayValue}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (!raw) {
                        setCalcHeightCm("");
                        return;
                      }
                      const num = Number(raw);
                      if (!Number.isFinite(num)) return;
                      setCalcHeightCm(
                        isImperial ? String(Math.round(num * 2.54 * 10) / 10) : raw,
                      );
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="calc-weight">
                    {isImperial ? "Weight (lbs)" : "Weight (kg)"}
                  </Label>
                  <Input
                    id="calc-weight"
                    type="number"
                    step="0.5"
                    min={isImperial ? "77" : "35"}
                    max={isImperial ? "550" : "250"}
                    placeholder={isImperial ? "e.g., 150" : "e.g., 68"}
                    value={weightDisplayValue}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (!raw) {
                        setCalcWeightKg("");
                        return;
                      }
                      const num = Number(raw);
                      if (!Number.isFinite(num)) return;
                      setCalcWeightKg(isImperial ? String(lbsToKg(num)) : raw);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="calc-gender">Gender</Label>
                  <select
                    id="calc-gender"
                    value={calcGender}
                    onChange={(e) => setCalcGender(e.target.value as Gender)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="non-binary">Non-binary</option>
                    <option value="prefer-not-to-say">Prefer not to say</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="calc-activity">Daily activity</Label>
                  <select
                    id="calc-activity"
                    value={calcActivity}
                    onChange={(e) =>
                      setCalcActivity(e.target.value as DailyActivityLevel)
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {Object.entries(ACTIVITY_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="calc-goal">Goal rule</Label>
                  <select
                    id="calc-goal"
                    value={calcGoal}
                    onChange={(e) => {
                      const nextGoal = e.target.value;
                      setCalcGoal(nextGoal);
                      setCalcAdjustment(
                        String(GOAL_CALORIE_ADJUSTMENTS[nextGoal] ?? 0),
                      );
                      setCalcProteinPerKg(
                        String(GOAL_PROTEIN_G_PER_KG[nextGoal] ?? 1.4),
                      );
                    }}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="weight-loss">Weight loss (−400 kcal)</option>
                    <option value="muscle-gain">Muscle gain (+250 kcal)</option>
                    <option value="body-recomposition">
                      Body recomposition (−100 kcal)
                    </option>
                    <option value="strength">Strength (+150 kcal)</option>
                    <option value="endurance">Endurance (+200 kcal)</option>
                    <option value="general-fitness">
                      Maintenance / General fitness
                    </option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="calc-adj">Calorie adj.</Label>
                  <Input
                    id="calc-adj"
                    type="number"
                    step="50"
                    value={calcAdjustment}
                    onChange={(e) => setCalcAdjustment(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="calc-prot">Protein g/kg</Label>
                  <Input
                    id="calc-prot"
                    type="number"
                    step="0.1"
                    min="0.8"
                    max="2.4"
                    value={calcProteinPerKg}
                    onChange={(e) => setCalcProteinPerKg(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="calc-fat">Fat % kcal</Label>
                  <Input
                    id="calc-fat"
                    type="number"
                    min="18"
                    max="40"
                    value={calcFatPercent}
                    onChange={(e) => setCalcFatPercent(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-4 text-xs">
                {estimate.hasCompleteInputs ? (
                  <>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        Estimated output ({estimate.equationUsed})
                      </span>
                      <span className="font-mono tabular-nums text-muted-foreground">
                        BMR {estimate.bmr} · TDEE {estimate.tdee} kcal (×
                        {estimate.activityMultiplier})
                      </span>
                    </div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
                      {estimate.calorieTarget} kcal · {estimate.proteinTargetG} g P ·{" "}
                      {estimate.carbsTargetG} g C · {estimate.fatTargetG} g F
                    </p>
                    {estimate.floorApplied && (
                      <p className="text-muted-foreground">
                        Minimum safety floor applied so estimated intake does not drop
                        below recommended baseline levels.
                      </p>
                    )}
                    <p className="text-muted-foreground">{estimate.disclaimer}</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={applyEstimateToTargets}
                    >
                      Apply estimate to targets
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-foreground">
                      Complete your body metrics to calculate targets
                    </p>
                    <p className="text-muted-foreground">
                      Missing: {estimate.missingFields.join(", ")}. Enter your own
                      values above (or finish your profile) to compute personalized
                      calorie and macro estimates.
                    </p>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  {hasSavedTargets
                    ? "Saved Daily Targets"
                    : "Suggested Daily Targets"}
                </CardTitle>
                <CardDescription>
                  {hasSavedTargets
                    ? "Adjust these values anytime; saving updates your Overview dashboard and AI meal plan defaults."
                    : "Not saved yet — adjust these starting values and click Save daily targets to sync them to your Overview dashboard."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="tgt-kcal">Calories</Label>
                    <Input
                      id="tgt-kcal"
                      type="number"
                      value={calorieTarget}
                      onChange={(e) => setCalorieTarget(Number(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tgt-p">Protein (g)</Label>
                    <Input
                      id="tgt-p"
                      type="number"
                      value={proteinTargetG}
                      onChange={(e) =>
                        setProteinTargetG(Number(e.target.value) || 0)
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tgt-c">Carbs (g)</Label>
                    <Input
                      id="tgt-c"
                      type="number"
                      value={carbsTargetG}
                      onChange={(e) => setCarbsTargetG(Number(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tgt-f">Fat (g)</Label>
                    <Input
                      id="tgt-f"
                      type="number"
                      value={fatTargetG}
                      onChange={(e) => setFatTargetG(Number(e.target.value) || 0)}
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  disabled={savingTargets}
                  onClick={() => void handleSaveTargets()}
                >
                  {savingTargets && <Loader2 className="animate-spin" />}
                  Save daily targets
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Food Preferences</CardTitle>
                <CardDescription>
                  Used by both the AI Meal Planner and diet-safe substitution filter.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pref-diet">Diet type</Label>
                  <select
                    id="pref-diet"
                    value={dietType}
                    onChange={(e) => setDietType(e.target.value as DietType)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="vegetarian">Vegetarian</option>
                    <option value="eggetarian">Eggetarian</option>
                    <option value="non-vegetarian">Non-vegetarian</option>
                    <option value="vegan">Vegan</option>
                  </select>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="pref-allergies">Allergies</Label>
                    <Input
                      id="pref-allergies"
                      placeholder="e.g., peanuts, dairy"
                      value={allergiesText}
                      onChange={(e) => setAllergiesText(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pref-restrictions">Restrictions</Label>
                    <Input
                      id="pref-restrictions"
                      placeholder="e.g., low oil, gluten-free"
                      value={restrictionsText}
                      onChange={(e) => setRestrictionsText(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pref-notes">Preferred foods</Label>
                  <Textarea
                    id="pref-notes"
                    rows={2}
                    placeholder="e.g., rajma-chawal, roti-dal, curd, eggs, seasonal fruits"
                    value={foodPreferences}
                    onChange={(e) => setFoodPreferences(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingPrefs}
                  onClick={() => void handleSavePreferences()}
                >
                  {savingPrefs && <Loader2 className="animate-spin" />}
                  Save preferences
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="substitutions">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Meal Substitutions</CardTitle>
              <CardDescription>
                Record of food swaps made to fit your preferences, budget, or
                schedule.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {substitutions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border px-5 py-10 text-center text-sm text-muted-foreground">
                  No meal substitutions saved yet. Use the swap button on any item in
                  your Meal Plan tab to log a replacement.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {substitutions.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex flex-col gap-1.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FoodThumbnail
                          foodName={sub.substitute_name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {sub.original_name}{" "}
                            <span className="text-muted-foreground">→</span>{" "}
                            {sub.substitute_name}
                          </p>
                          {sub.reason && (
                            <p className="text-xs text-muted-foreground">
                              {sub.reason}
                            </p>
                          )}
                        </div>
                      </div>
                      <p className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                        {sub.calories} kcal · {sub.protein_g}g P · {sub.carbs_g}g C ·{" "}
                        {sub.fat_g}g F
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <GenerateMealPlanDialog
        open={generatorOpen}
        onOpenChange={setGeneratorOpen}
        account={account}
        targets={{
          calorieTarget,
          proteinTargetG,
          carbsTargetG,
          fatTargetG,
        }}
        defaultDietType={dietType}
        hasExistingPlan={Boolean(plan)}
        onPlanGenerated={handlePlanGenerated}
      />

      <OverwriteMealPlanConfirmDialog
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

      <EditMealItemDialog
        open={editDialogState.open}
        onOpenChange={(next) =>
          setEditDialogState((prev) => ({ ...prev, open: next }))
        }
        mode={editDialogState.mode}
        initialSlot={editDialogState.slot}
        initialItem={editDialogState.item}
        dietType={plan?.diet_type ?? dietType}
        saving={savingItem}
        onSave={(draft) => void handleSaveMealItem(draft)}
      />

      <SubstituteMealDialog
        open={Boolean(substituteTarget)}
        onOpenChange={(next) => {
          if (!next) setSubstituteTarget(null);
        }}
        originalItem={substituteTarget}
        dietType={plan?.diet_type ?? dietType}
        allergies={parsedAllergies}
        saving={savingSub}
        onSelectSubstitute={(replacement, reason) =>
          void handleSubstitute(replacement, reason)
        }
      />
    </div>
  );
}
