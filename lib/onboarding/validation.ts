import type {
  DailyActivityLevel,
  DietType,
  ExperienceLevel,
  Gender,
  GoalFocus,
  PreferredWorkoutTime,
  UnitSystem,
  WorkoutEnvironment,
} from "@/types/database";

export interface OnboardingFormState {
  // Step 1: Personal info
  fullName: string;
  dateOfBirth: string;
  gender: Gender | "";
  heightUnit: "cm" | "ft";
  heightCm: string;
  heightFt: string;
  heightIn: string;
  weightUnit: "kg" | "lbs";
  weightValue: string;
  targetWeightValue: string;
  // Step 2: Experience
  experienceLevel: ExperienceLevel | "";
  // Step 3: Goals
  fitnessGoals: GoalFocus[];
  // Step 4: Lifestyle
  occupation: string;
  workingHours: string;
  dailyActivityLevel: DailyActivityLevel | "";
  preferredWorkoutTime: PreferredWorkoutTime | "";
  availableWorkoutDurationMin: number | null;
  availableWorkoutDays: string[];
  workoutEnvironment: WorkoutEnvironment | "";
  // Step 5: Nutrition
  dietType: DietType | "";
  foodAllergiesText: string;
  dietaryRestrictions: string[];
  foodPreferences: string;
  // Step 6: Safety
  injuries: string;
  exerciseLimitations: string;
  healthRestrictions: string;
}

export const INITIAL_ONBOARDING_STATE: OnboardingFormState = {
  fullName: "",
  dateOfBirth: "",
  gender: "",
  heightUnit: "cm",
  heightCm: "",
  heightFt: "",
  heightIn: "",
  weightUnit: "kg",
  weightValue: "",
  targetWeightValue: "",
  experienceLevel: "",
  fitnessGoals: [],
  occupation: "",
  workingHours: "",
  dailyActivityLevel: "",
  preferredWorkoutTime: "",
  availableWorkoutDurationMin: 45,
  availableWorkoutDays: [],
  workoutEnvironment: "",
  dietType: "",
  foodAllergiesText: "",
  dietaryRestrictions: [],
  foodPreferences: "",
  injuries: "",
  exerciseLimitations: "",
  healthRestrictions: "",
};

export function calculateAgeFromDob(dob: string): number | null {
  if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
    return null;
  }
  const [year, month, day] = dob.split("-").map(Number);
  const birth = new Date(year, month - 1, day);
  if (
    birth.getFullYear() !== year ||
    birth.getMonth() !== month - 1 ||
    birth.getDate() !== day
  ) {
    return null;
  }

  const today = new Date();
  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() - (month - 1);
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }
  return age >= 0 && age <= 120 ? age : null;
}

export function feetInchesToCm(ft: number, inches: number): number {
  return Math.round(((ft * 12 + inches) * 2.54) * 10) / 10;
}

export function cmToFeetInches(cm: number): { ft: number; inches: number } {
  const totalInches = cm / 2.54;
  const ft = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches - ft * 12);
  if (inches === 12) {
    return { ft: ft + 1, inches: 0 };
  }
  return { ft, inches };
}

export function lbsToKg(lbs: number): number {
  return Math.round((lbs * 0.45359237) * 10) / 10;
}

export function kgToLbs(kg: number): number {
  return Math.round((kg / 0.45359237) * 10) / 10;
}

export function parseTagList(raw: string): string[] {
  const seen = new Set<string>();
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => {
      if (!item) return false;
      const key = item.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function resolveHeightCm(state: OnboardingFormState): number | null {
  if (state.heightUnit === "cm") {
    const val = Number(state.heightCm);
    return Number.isFinite(val) && val > 0 ? Math.round(val * 10) / 10 : null;
  }
  const ft = Number(state.heightFt);
  const inches = Number(state.heightIn || "0");
  if (!Number.isFinite(ft) || ft <= 0 || !Number.isFinite(inches) || inches < 0) {
    return null;
  }
  return feetInchesToCm(ft, inches);
}

export function resolveWeightKg(raw: string, unit: "kg" | "lbs"): number | null {
  if (!raw.trim()) return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return null;
  return unit === "kg" ? Math.round(num * 10) / 10 : lbsToKg(num);
}

export function validateOnboardingStep(
  step: number,
  state: OnboardingFormState,
): string | null {
  if (step === 1) {
    if (state.fullName.trim().length < 2) {
      return "Enter your full name.";
    }
    const age = calculateAgeFromDob(state.dateOfBirth);
    if (age === null) {
      return "Enter a valid date of birth.";
    }
    if (age < 13 || age > 100) {
      return "Date of birth must represent an age between 13 and 100.";
    }
    const heightCm = resolveHeightCm(state);
    if (heightCm === null || heightCm < 100 || heightCm > 250) {
      return state.heightUnit === "cm"
        ? "Enter a valid height between 100 cm and 250 cm."
        : "Enter a valid height between 3 ft 3 in and 8 ft 2 in.";
    }
    const weightKg = resolveWeightKg(state.weightValue, state.weightUnit);
    if (weightKg === null || weightKg < 25 || weightKg > 350) {
      return state.weightUnit === "kg"
        ? "Enter a valid current weight between 25 kg and 350 kg."
        : "Enter a valid current weight between 55 lbs and 770 lbs.";
    }
    if (state.targetWeightValue.trim()) {
      const targetKg = resolveWeightKg(state.targetWeightValue, state.weightUnit);
      if (targetKg === null || targetKg < 25 || targetKg > 350) {
        return state.weightUnit === "kg"
          ? "Enter a valid target weight between 25 kg and 350 kg, or leave it blank."
          : "Enter a valid target weight between 55 lbs and 770 lbs, or leave it blank.";
      }
    }
    return null;
  }

  if (step === 2) {
    if (!state.experienceLevel) {
      return "Select your current fitness experience level.";
    }
    return null;
  }

  if (step === 3) {
    if (state.fitnessGoals.length === 0) {
      return "Select at least one fitness goal to continue.";
    }
    return null;
  }

  if (step === 4) {
    if (state.workingHours.trim()) {
      const hrs = Number(state.workingHours);
      if (!Number.isFinite(hrs) || hrs < 0 || hrs > 100) {
        return "Working hours per week should be between 0 and 100.";
      }
    }
    return null;
  }

  return null;
}

export function formatWeight(kg: number | null, unit: UnitSystem = "metric"): string {
  if (kg == null) return "Not set";
  return unit === "metric" ? `${kg} kg` : `${kgToLbs(kg)} lbs`;
}

export function formatHeight(cm: number | null, unit: UnitSystem = "metric"): string {
  if (cm == null) return "Not set";
  if (unit === "metric") return `${cm} cm`;
  const { ft, inches } = cmToFeetInches(cm);
  return `${ft} ft ${inches} in`;
}

export const GOAL_LABELS: Record<string, string> = {
  "weight-loss": "Weight loss",
  "muscle-gain": "Muscle gain",
  "body-recomposition": "Body recomposition",
  "general-fitness": "General fitness",
  strength: "Strength improvement",
  endurance: "Endurance improvement",
  "healthy-lifestyle": "Maintaining a healthy lifestyle",
  mobility: "Mobility",
  nutrition: "Nutrition",
  balance: "Balance",
};

export const WORKOUT_DAYS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

export const COMMON_RESTRICTIONS = [
  "Lactose-free",
  "Gluten-free",
  "Nut-free",
  "Low sodium",
  "Halal",
  "Kosher",
  "No refined sugar",
] as const;
