import type { DailyActivityLevel, Gender, GoalFocus } from "@/types/database";

export interface TargetCalculationInput {
  ageYears: number | null;
  gender: Gender | null;
  heightCm: number | null;
  weightKg: number | null;
  activityLevel: DailyActivityLevel | null;
  goalFocus: GoalFocus | string | null;
  /** Optional configurable overrides */
  proteinGramsPerKg?: number;
  fatPercentOfCalories?: number;
  customCalorieAdjustment?: number;
}

export interface CalculatedNutritionTargets {
  hasCompleteInputs: boolean;
  bmr: number | null;
  tdee: number | null;
  calorieTarget: number | null;
  proteinTargetG: number | null;
  carbsTargetG: number | null;
  fatTargetG: number | null;
  activityMultiplier: number;
  calorieAdjustment: number;
  proteinGramsPerKg: number;
  fatPercentOfCalories: number;
  equationUsed: string;
  floorApplied: boolean;
  missingFields: string[];
  disclaimer: string;
}

export const ACTIVITY_MULTIPLIERS: Record<DailyActivityLevel, number> = {
  sedentary: 1.2,
  "lightly-active": 1.375,
  "moderately-active": 1.55,
  "very-active": 1.725,
};

export const ACTIVITY_LABELS: Record<DailyActivityLevel, string> = {
  sedentary: "Sedentary (desk job, minimal exercise)",
  "lightly-active": "Lightly active (light walks / 1–3 workouts/wk)",
  "moderately-active": "Moderately active (3–5 workouts/wk)",
  "very-active": "Very active (hard training / physical job)",
};

export const GOAL_CALORIE_ADJUSTMENTS: Record<string, number> = {
  "weight-loss": -400,
  "muscle-gain": 250,
  "body-recomposition": -100,
  strength: 150,
  endurance: 200,
  "general-fitness": 0,
  "healthy-lifestyle": 0,
  mobility: 0,
  nutrition: 0,
  balance: 0,
};

export const GOAL_PROTEIN_G_PER_KG: Record<string, number> = {
  "weight-loss": 1.8,
  "muscle-gain": 1.8,
  "body-recomposition": 1.9,
  strength: 1.7,
  endurance: 1.5,
  "general-fitness": 1.4,
  "healthy-lifestyle": 1.3,
  mobility: 1.2,
  nutrition: 1.3,
  balance: 1.3,
};

function roundToNearest(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/**
 * Computes transparent estimated daily calorie and macronutrient targets
 * using the Mifflin-St Jeor BMR equation and configurable goal rules.
 * Returns null targets with missingFields when age, height, or weight are unset.
 */
export function calculateNutritionTargets(
  input: TargetCalculationInput,
): CalculatedNutritionTargets {
  const missingFields: string[] = [];
  if (!input.ageYears || !Number.isFinite(input.ageYears)) missingFields.push("age");
  if (!input.heightCm || !Number.isFinite(input.heightCm)) missingFields.push("height");
  if (!input.weightKg || !Number.isFinite(input.weightKg)) missingFields.push("weight");

  const activity = input.activityLevel ?? "lightly-active";
  const goal = input.goalFocus ?? "general-fitness";
  const activityMultiplier = ACTIVITY_MULTIPLIERS[activity];
  const calorieAdjustment =
    input.customCalorieAdjustment ?? GOAL_CALORIE_ADJUSTMENTS[goal] ?? 0;
  const proteinGramsPerKg =
    input.proteinGramsPerKg ?? GOAL_PROTEIN_G_PER_KG[goal] ?? 1.4;
  const fatPercentOfCalories = Math.max(
    18,
    Math.min(40, input.fatPercentOfCalories ?? 25),
  );

  const equationNote =
    input.gender === "male"
      ? "Mifflin-St Jeor (male constant +5)"
      : input.gender === "female"
        ? "Mifflin-St Jeor (female constant −161)"
        : "Mifflin-St Jeor (neutral midpoint −78)";

  const disclaimer =
    "These numbers are estimated starting points based on standard equations, not medical prescriptions. Adjust gradually based on energy, hunger, and weekly progress.";

  if (missingFields.length > 0) {
    return {
      hasCompleteInputs: false,
      bmr: null,
      tdee: null,
      calorieTarget: null,
      proteinTargetG: null,
      carbsTargetG: null,
      fatTargetG: null,
      activityMultiplier,
      calorieAdjustment,
      proteinGramsPerKg,
      fatPercentOfCalories,
      equationUsed: equationNote,
      floorApplied: false,
      missingFields,
      disclaimer,
    };
  }

  const age = Math.max(14, Math.min(100, input.ageYears!));
  const height = Math.max(120, Math.min(230, input.heightCm!));
  const weight = Math.max(35, Math.min(250, input.weightKg!));

  // Mifflin-St Jeor BMR equation (kcal/day)
  const base = 10 * weight + 6.25 * height - 5 * age;
  let bmrRaw: number;
  let safeFloor: number;

  if (input.gender === "male") {
    bmrRaw = base + 5;
    safeFloor = 1500;
  } else if (input.gender === "female") {
    bmrRaw = base - 161;
    safeFloor = 1200;
  } else {
    bmrRaw = base - 78;
    safeFloor = 1350;
  }

  const bmr = Math.round(bmrRaw);
  const tdee = Math.round(bmr * activityMultiplier);

  const rawTarget = tdee + calorieAdjustment;
  const floorApplied = rawTarget < safeFloor;
  const calorieTarget = roundToNearest(Math.max(safeFloor, rawTarget), 25);

  // Macro calculation: Protein (4 kcal/g), Fat (9 kcal/g), remainder Carbs (4 kcal/g)
  const proteinTargetG = Math.max(45, Math.round(weight * proteinGramsPerKg));
  const fatTargetG = Math.max(
    30,
    Math.round((calorieTarget * (fatPercentOfCalories / 100)) / 9),
  );
  const remainingKcal = calorieTarget - proteinTargetG * 4 - fatTargetG * 9;
  const carbsTargetG = Math.max(50, Math.round(remainingKcal / 4));

  return {
    hasCompleteInputs: true,
    bmr,
    tdee,
    calorieTarget,
    proteinTargetG,
    carbsTargetG,
    fatTargetG,
    activityMultiplier,
    calorieAdjustment,
    proteinGramsPerKg,
    fatPercentOfCalories,
    equationUsed: equationNote,
    floorApplied,
    missingFields,
    disclaimer,
  };
}
