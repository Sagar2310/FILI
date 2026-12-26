import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  COMMON_RESTRICTIONS,
  WORKOUT_DAYS,
  calculateAgeFromDob,
  cmToFeetInches,
  feetInchesToCm,
  kgToLbs,
  lbsToKg,
  type OnboardingFormState,
} from "@/lib/onboarding/validation";
import type {
  DailyActivityLevel,
  DietType,
  ExperienceLevel,
  Gender,
  GoalFocus,
  PreferredWorkoutTime,
  WorkoutEnvironment,
} from "@/types/database";
import { cn } from "@/lib/utils";

interface StepProps {
  state: OnboardingFormState;
  onChange: (patch: Partial<OnboardingFormState>) => void;
}

const GENDER_OPTIONS: Array<{ value: Gender; label: string }> = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "non-binary", label: "Non-binary" },
  { value: "prefer-not-to-say", label: "Prefer not to say" },
];

export function PersonalInfoStep({ state, onChange }: StepProps) {
  const age = calculateAgeFromDob(state.dateOfBirth);

  const handleHeightUnitChange = (nextUnit: "cm" | "ft") => {
    if (nextUnit === state.heightUnit) return;
    if (nextUnit === "ft" && state.heightCm.trim()) {
      const cm = Number(state.heightCm);
      if (Number.isFinite(cm) && cm > 0) {
        const { ft, inches } = cmToFeetInches(cm);
        onChange({ heightUnit: "ft", heightFt: String(ft), heightIn: String(inches) });
        return;
      }
    }
    if (nextUnit === "cm" && state.heightFt.trim()) {
      const ft = Number(state.heightFt);
      const inches = Number(state.heightIn || "0");
      if (Number.isFinite(ft) && ft > 0) {
        onChange({ heightUnit: "cm", heightCm: String(feetInchesToCm(ft, inches)) });
        return;
      }
    }
    onChange({ heightUnit: nextUnit });
  };

  const handleWeightUnitChange = (nextUnit: "kg" | "lbs") => {
    if (nextUnit === state.weightUnit) return;
    const convert = (raw: string) => {
      if (!raw.trim()) return "";
      const num = Number(raw);
      if (!Number.isFinite(num) || num <= 0) return raw;
      return String(nextUnit === "lbs" ? kgToLbs(num) : lbsToKg(num));
    };
    onChange({
      weightUnit: nextUnit,
      weightValue: convert(state.weightValue),
      targetWeightValue: convert(state.targetWeightValue),
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="ob-name">Full name</Label>
          <Input
            id="ob-name"
            placeholder="Your full name"
            value={state.fullName}
            onChange={(e) => onChange({ fullName: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ob-dob">Date of birth</Label>
          <Input
            id="ob-dob"
            type="date"
            value={state.dateOfBirth}
            onChange={(e) => onChange({ dateOfBirth: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ob-age">Calculated age</Label>
          <div
            id="ob-age"
            className="flex h-10 items-center rounded-md border border-border bg-muted/60 px-3 font-mono text-sm tabular-nums text-foreground"
          >
            {age !== null ? `${age} years` : "Enter date of birth"}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label>
          Gender{" "}
          <span className="text-xs font-normal text-muted-foreground">
            (optional)
          </span>
        </Label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {GENDER_OPTIONS.map((option) => {
            const active = state.gender === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() =>
                  onChange({ gender: active ? "" : option.value })
                }
                className={cn(
                  "rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-accent/70 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 border-t border-border pt-5 sm:grid-cols-2">
        {/* Height */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label>Height</Label>
            <div className="inline-flex rounded-md bg-muted p-0.5 text-[11px]">
              {(["cm", "ft"] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => handleHeightUnitChange(unit)}
                  className={cn(
                    "rounded px-2 py-0.5 font-medium transition-colors cursor-pointer",
                    state.heightUnit === unit
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {unit === "cm" ? "cm" : "ft / in"}
                </button>
              ))}
            </div>
          </div>
          {state.heightUnit === "cm" ? (
            <Input
              type="number"
              step="0.1"
              placeholder="e.g., 178"
              aria-label="Height in centimeters"
              value={state.heightCm}
              onChange={(e) => onChange({ heightCm: e.target.value })}
            />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                min="3"
                max="8"
                placeholder="ft"
                aria-label="Height feet"
                value={state.heightFt}
                onChange={(e) => onChange({ heightFt: e.target.value })}
              />
              <Input
                type="number"
                min="0"
                max="11"
                placeholder="in"
                aria-label="Height inches"
                value={state.heightIn}
                onChange={(e) => onChange({ heightIn: e.target.value })}
              />
            </div>
          )}
        </div>

        {/* Weight & Target Weight */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="ob-weight">Current weight</Label>
            <div className="inline-flex rounded-md bg-muted p-0.5 text-[11px]">
              {(["kg", "lbs"] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => handleWeightUnitChange(unit)}
                  className={cn(
                    "rounded px-2 py-0.5 font-medium transition-colors cursor-pointer",
                    state.weightUnit === unit
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {unit}
                </button>
              ))}
            </div>
          </div>
          <Input
            id="ob-weight"
            type="number"
            step="0.1"
            placeholder={state.weightUnit === "kg" ? "e.g., 74.5" : "e.g., 164"}
            value={state.weightValue}
            onChange={(e) => onChange({ weightValue: e.target.value })}
          />
        </div>
      </div>

      <div className="max-w-xs space-y-2">
        <Label htmlFor="ob-target-weight">
          Target weight ({state.weightUnit}){" "}
          <span className="text-xs font-normal text-muted-foreground">
            (optional)
          </span>
        </Label>
        <Input
          id="ob-target-weight"
          type="number"
          step="0.1"
          placeholder="Leave blank if not applicable"
          value={state.targetWeightValue}
          onChange={(e) => onChange({ targetWeightValue: e.target.value })}
        />
      </div>
    </div>
  );
}

const EXPERIENCE_OPTIONS: Array<{
  id: ExperienceLevel;
  title: string;
  detail: string;
}> = [
  {
    id: "beginner",
    title: "Beginner",
    detail: "New to structured training or returning after more than 6 months away.",
  },
  {
    id: "intermediate",
    title: "Intermediate",
    detail: "Training consistently for 6+ months and comfortable with core compound movements.",
  },
  {
    id: "advanced",
    title: "Advanced",
    detail: "Multi-year structured training background managing progressive volume and recovery.",
  },
];

export function ExperienceStep({ state, onChange }: StepProps) {
  return (
    <div className="space-y-3">
      {EXPERIENCE_OPTIONS.map((option) => {
        const active = state.experienceLevel === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange({ experienceLevel: option.id })}
            className={cn(
              "flex w-full items-start justify-between gap-4 rounded-xl border p-5 text-left transition-colors cursor-pointer",
              active
                ? "border-primary bg-accent/60"
                : "border-border bg-background hover:bg-muted/60",
            )}
          >
            <div>
              <p className="font-display text-base font-semibold text-foreground">
                {option.title}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {option.detail}
              </p>
            </div>
            {active && <Check className="mt-1 h-4 w-4 shrink-0 text-primary" />}
          </button>
        );
      })}
    </div>
  );
}

const GOAL_CHOICES: Array<{ id: GoalFocus; title: string; detail: string }> = [
  { id: "weight-loss", title: "Weight loss", detail: "Sustainable fat reduction with energy balance." },
  { id: "muscle-gain", title: "Muscle gain", detail: "Lean hypertrophy supported by resistance work." },
  { id: "body-recomposition", title: "Body recomposition", detail: "Build muscle while gradually lowering body fat." },
  { id: "general-fitness", title: "General fitness", detail: "Well-rounded strength, stamina, and mobility." },
  { id: "strength", title: "Strength improvement", detail: "Increase maximal and functional force output." },
  { id: "endurance", title: "Endurance improvement", detail: "Expand aerobic base and sustained pacing." },
  { id: "healthy-lifestyle", title: "Maintaining a healthy lifestyle", detail: "Consistent sleep, movement, and balanced meals." },
];

export function GoalsStep({ state, onChange }: StepProps) {
  const toggleGoal = (goalId: GoalFocus) => {
    const exists = state.fitnessGoals.includes(goalId);
    const next = exists
      ? state.fitnessGoals.filter((item) => item !== goalId)
      : [...state.fitnessGoals, goalId];
    onChange({ fitnessGoals: next });
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Select one or more goals. Your first selection becomes your primary focus.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {GOAL_CHOICES.map((goal) => {
          const active = state.fitnessGoals.includes(goal.id);
          return (
            <button
              key={goal.id}
              type="button"
              onClick={() => toggleGoal(goal.id)}
              className={cn(
                "flex flex-col rounded-xl border p-4 text-left transition-colors cursor-pointer",
                active
                  ? "border-primary bg-accent/60"
                  : "border-border bg-background hover:bg-muted/60",
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-display text-sm font-semibold text-foreground">
                  {goal.title}
                </span>
                {active && <Check className="h-4 w-4 shrink-0 text-primary" />}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {goal.detail}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const ACTIVITY_OPTIONS: Array<{ value: DailyActivityLevel; label: string }> = [
  { value: "sedentary", label: "Sedentary (mostly seated)" },
  { value: "lightly-active", label: "Lightly active (light walking)" },
  { value: "moderately-active", label: "Moderately active (on feet daily)" },
  { value: "very-active", label: "Very active (physical job)" },
];

const TIME_OPTIONS: Array<{ value: PreferredWorkoutTime; label: string }> = [
  { value: "morning", label: "Morning" },
  { value: "midday", label: "Midday" },
  { value: "evening", label: "Evening" },
  { value: "flexible", label: "Flexible" },
];

const DURATION_OPTIONS = [20, 30, 45, 60, 75, 90];

const ENV_OPTIONS: Array<{ value: WorkoutEnvironment; label: string }> = [
  { value: "gym", label: "Gym" },
  { value: "home", label: "Home" },
  { value: "hybrid", label: "Both / Hybrid" },
];

export function LifestyleStep({ state, onChange }: StepProps) {
  const toggleDay = (day: string) => {
    const exists = state.availableWorkoutDays.includes(day);
    onChange({
      availableWorkoutDays: exists
        ? state.availableWorkoutDays.filter((d) => d !== day)
        : [...state.availableWorkoutDays, day],
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="ob-occupation">Occupation</Label>
          <Input
            id="ob-occupation"
            placeholder="e.g., Software engineer, Student"
            value={state.occupation}
            onChange={(e) => onChange({ occupation: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ob-hours">Working hours per week</Label>
          <Input
            id="ob-hours"
            type="number"
            min="0"
            max="100"
            placeholder="e.g., 40"
            value={state.workingHours}
            onChange={(e) => onChange({ workingHours: e.target.value })}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="ob-activity">Daily activity level</Label>
        <select
          id="ob-activity"
          value={state.dailyActivityLevel}
          onChange={(e) =>
            onChange({
              dailyActivityLevel: e.target.value as DailyActivityLevel | "",
            })
          }
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">Select activity level</option>
          {ACTIVITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Preferred workout time</Label>
          <div className="grid grid-cols-2 gap-2">
            {TIME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ preferredWorkoutTime: opt.value })}
                className={cn(
                  "rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                  state.preferredWorkoutTime === opt.value
                    ? "border-primary bg-accent/70 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Workout environment</Label>
          <div className="grid grid-cols-3 gap-2">
            {ENV_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ workoutEnvironment: opt.value })}
                className={cn(
                  "rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                  state.workoutEnvironment === opt.value
                    ? "border-primary bg-accent/70 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Available workout duration (minutes)</Label>
        <div className="flex flex-wrap gap-2">
          {DURATION_OPTIONS.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => onChange({ availableWorkoutDurationMin: mins })}
              className={cn(
                "rounded-lg border px-3.5 py-2 font-mono text-xs font-medium tabular-nums transition-colors cursor-pointer",
                state.availableWorkoutDurationMin === mins
                  ? "border-primary bg-accent/70 text-foreground"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {mins} min
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Available workout days</Label>
        <div className="flex flex-wrap gap-2">
          {WORKOUT_DAYS.map((day) => {
            const active = state.availableWorkoutDays.includes(day);
            return (
              <button
                key={day}
                type="button"
                onClick={() => toggleDay(day)}
                className={cn(
                  "h-10 w-12 rounded-lg border text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-accent/70 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const DIET_OPTIONS: Array<{ value: DietType; label: string }> = [
  { value: "vegetarian", label: "Vegetarian" },
  { value: "non-vegetarian", label: "Non-vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "eggetarian", label: "Eggetarian" },
];

export function NutritionStep({ state, onChange }: StepProps) {
  const toggleRestriction = (item: string) => {
    const exists = state.dietaryRestrictions.includes(item);
    onChange({
      dietaryRestrictions: exists
        ? state.dietaryRestrictions.filter((r) => r !== item)
        : [...state.dietaryRestrictions, item],
    });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label>Dietary pattern</Label>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {DIET_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ dietType: opt.value })}
              className={cn(
                "rounded-lg border px-3 py-3 text-xs font-medium transition-colors cursor-pointer",
                state.dietType === opt.value
                  ? "border-primary bg-accent/70 text-foreground"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="ob-allergies">Food allergies (comma-separated)</Label>
        <Input
          id="ob-allergies"
          placeholder="e.g., Peanuts, shellfish, sesame"
          value={state.foodAllergiesText}
          onChange={(e) => onChange({ foodAllergiesText: e.target.value })}
        />
      </div>

      <div className="space-y-2">
        <Label>Dietary restrictions</Label>
        <div className="flex flex-wrap gap-2">
          {COMMON_RESTRICTIONS.map((item) => {
            const active = state.dietaryRestrictions.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => toggleRestriction(item)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-accent/70 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="ob-food-prefs">Food preferences &amp; dislikes</Label>
        <Textarea
          id="ob-food-prefs"
          placeholder="Share cuisines, staple ingredients you enjoy, or foods you prefer to avoid."
          value={state.foodPreferences}
          onChange={(e) => onChange({ foodPreferences: e.target.value })}
        />
      </div>
    </div>
  );
}

export function SafetyStep({ state, onChange }: StepProps) {
  return (
    <div className="space-y-5">
      <p className="rounded-lg border border-border bg-muted/50 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        FILI records safety context only to help you stay mindful of limitations.
        It does not provide medical advice, diagnoses, or exercise prescriptions.
        Consult a qualified healthcare professional before starting a new program.
      </p>

      <div className="space-y-2">
        <Label htmlFor="ob-injuries">
          Current or past injuries{" "}
          <span className="text-xs font-normal text-muted-foreground">
            (optional)
          </span>
        </Label>
        <Textarea
          id="ob-injuries"
          placeholder="e.g., Left shoulder impingement, prior ankle sprain"
          value={state.injuries}
          onChange={(e) => onChange({ injuries: e.target.value })}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="ob-limitations">
          Exercise limitations{" "}
          <span className="text-xs font-normal text-muted-foreground">
            (optional)
          </span>
        </Label>
        <Textarea
          id="ob-limitations"
          placeholder="e.g., Avoid deep overhead pressing or high-impact jumping"
          value={state.exerciseLimitations}
          onChange={(e) => onChange({ exerciseLimitations: e.target.value })}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="ob-health-notes">
          Relevant health restrictions{" "}
          <span className="text-xs font-normal text-muted-foreground">
            (optional)
          </span>
        </Label>
        <Textarea
          id="ob-health-notes"
          placeholder="e.g., Hypertension, asthma, pregnancy, or physician guidance"
          value={state.healthRestrictions}
          onChange={(e) => onChange({ healthRestrictions: e.target.value })}
        />
      </div>
    </div>
  );
}
