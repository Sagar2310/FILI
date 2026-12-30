import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PreviewNotice } from "@/components/ui/preview-notice";
import {
  ExperienceStep,
  GoalsStep,
  LifestyleStep,
  NutritionStep,
  PersonalInfoStep,
  SafetyStep,
} from "@/features/onboarding/onboarding-steps";
import { useAppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";
import { saveStoredProfileGender } from "@/lib/media/images";
import {
  INITIAL_ONBOARDING_STATE,
  calculateAgeFromDob,
  cmToFeetInches,
  kgToLbs,
  parseTagList,
  resolveHeightCm,
  resolveWeightKg,
  validateOnboardingStep,
  type OnboardingFormState,
} from "@/lib/onboarding/validation";
import { accountService } from "@/services/account.service";
import type { GoalFocus } from "@/types/database";
import { cn } from "@/lib/utils";

const STEPS = [
  { number: 1, title: "Personal information", shortLabel: "Personal", subtitle: "Your body baseline and calculated age.", skippable: false },
  { number: 2, title: "Fitness experience", shortLabel: "Experience", subtitle: "Select the level that best matches your background.", skippable: false },
  { number: 3, title: "Fitness goals", shortLabel: "Goals", subtitle: "Pick the outcomes you care about most right now.", skippable: false },
  { number: 4, title: "Lifestyle", shortLabel: "Lifestyle", subtitle: "Schedule, work cadence, and preferred training environment.", skippable: true },
  { number: 5, title: "Nutrition preferences", shortLabel: "Nutrition", subtitle: "Dietary pattern, allergies, and food preferences.", skippable: true },
  { number: 6, title: "Safety information", shortLabel: "Safety", subtitle: "Injuries, limitations, and health considerations.", skippable: true },
] as const;

const ONBOARDING_DRAFT_PREFIX = "fili:onboarding-draft:";

function getDraftKey(userId?: string | null): string {
  return `${ONBOARDING_DRAFT_PREFIX}${userId || "preview"}`;
}

function loadDraft(userId?: string | null): { step: number; form: OnboardingFormState } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getDraftKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { step?: unknown; form?: unknown };
    if (!parsed || typeof parsed.form !== "object" || parsed.form === null) {
      return null;
    }
    const safeStep =
      typeof parsed.step === "number" && parsed.step >= 1 && parsed.step <= STEPS.length
        ? Math.round(parsed.step)
        : 1;
    return {
      step: safeStep,
      form: { ...INITIAL_ONBOARDING_STATE, ...(parsed.form as Partial<OnboardingFormState>) },
    };
  } catch {
    return null;
  }
}

function saveDraft(userId: string | null | undefined, step: number, form: OnboardingFormState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getDraftKey(userId), JSON.stringify({ step, form }));
  } catch {
    // Ignore storage quota errors
  }
}

function clearDraft(userId?: string | null) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(getDraftKey(userId));
  } catch {
    // Ignore storage errors
  }
}

export default function OnboardingPage() {
  const { navigate } = useAppRoute();
  const { user, isConfigured } = useAuth();
  const isLive = Boolean(user && isConfigured);

  const [step, setStep] = useState(() => loadDraft(user?.id)?.step ?? 1);
  const [form, setForm] = useState<OnboardingFormState>(
    () => loadDraft(user?.id)?.form ?? INITIAL_ONBOARDING_STATE,
  );
  const [loadingExisting, setLoadingExisting] = useState(isLive);
  const [draftHydrated, setDraftHydrated] = useState(!isLive);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Persist draft on every change after initial hydration so refreshing keeps answers & step
  useEffect(() => {
    if (!draftHydrated) return;
    saveDraft(user?.id, step, form);
  }, [draftHydrated, form, step, user?.id]);

  // Pre-fill existing saved profile so revisiting onboarding never duplicates or wipes data
  useEffect(() => {
    if (!isLive) {
      const existingDraft = loadDraft(null);
      if (existingDraft) {
        setStep(existingDraft.step);
        setForm(existingDraft.form);
      }
      setDraftHydrated(true);
      return;
    }
    let mounted = true;
    setLoadingExisting(true);

    accountService
      .getSnapshot()
      .then(({ profile, lifestyle, nutritionPreferences, safetyProfile, preferences, settings }) => {
        if (!mounted) return;
        const draft = loadDraft(user?.id);
        const unitSystem = preferences?.unit_system ?? "metric";
        const heightUnit = unitSystem === "imperial" ? "ft" : "cm";
        const weightUnit = unitSystem === "imperial" ? "lbs" : "kg";
        const ftIn =
          profile?.height_cm != null ? cmToFeetInches(profile.height_cm) : null;

        const serverForm: OnboardingFormState = {
          fullName: profile?.full_name ?? "",
          dateOfBirth: profile?.date_of_birth ?? "",
          gender: profile?.gender ?? "",
          heightUnit,
          heightCm: profile?.height_cm != null ? String(profile.height_cm) : "",
          heightFt: ftIn ? String(ftIn.ft) : "",
          heightIn: ftIn ? String(ftIn.inches) : "",
          weightUnit,
          weightValue:
            profile?.weight_kg != null
              ? String(
                  weightUnit === "lbs"
                    ? kgToLbs(profile.weight_kg)
                    : profile.weight_kg,
                )
              : "",
          targetWeightValue:
            profile?.target_weight_kg != null
              ? String(
                  weightUnit === "lbs"
                    ? kgToLbs(profile.target_weight_kg)
                    : profile.target_weight_kg,
                )
              : "",
          experienceLevel: profile?.experience_level ?? "",
          fitnessGoals: (profile?.fitness_goals ?? []) as GoalFocus[],
          occupation: lifestyle?.occupation ?? "",
          workingHours:
            lifestyle?.working_hours_per_week != null
              ? String(lifestyle.working_hours_per_week)
              : "",
          dailyActivityLevel: lifestyle?.daily_activity_level ?? "",
          preferredWorkoutTime: lifestyle?.preferred_workout_time ?? "",
          availableWorkoutDurationMin:
            lifestyle?.available_workout_duration_min ?? 45,
          availableWorkoutDays: lifestyle?.available_workout_days ?? [],
          workoutEnvironment: lifestyle?.workout_environment ?? "",
          dietType: nutritionPreferences?.diet_type ?? "",
          foodAllergiesText: (nutritionPreferences?.food_allergies ?? []).join(", "),
          dietaryRestrictions: nutritionPreferences?.dietary_restrictions ?? [],
          foodPreferences: nutritionPreferences?.food_preferences ?? "",
          injuries: safetyProfile?.injuries ?? "",
          exerciseLimitations: safetyProfile?.exercise_limitations ?? "",
          healthRestrictions: safetyProfile?.health_restrictions ?? "",
        };

        // If user is mid-onboarding and has an in-progress draft, preserve it across refresh
        if (!settings?.onboarding_completed && draft) {
          setStep(draft.step);
          setForm({
            ...serverForm,
            ...draft.form,
          });
        } else {
          setForm(serverForm);
        }
      })
      .catch(() => {
        // Keep local draft if initial fetch fails
        const draft = loadDraft(user?.id);
        if (mounted && draft) {
          setStep(draft.step);
          setForm(draft.form);
        }
      })
      .finally(() => {
        if (mounted) {
          setLoadingExisting(false);
          setDraftHydrated(true);
        }
      });

    return () => {
      mounted = false;
    };
  }, [isLive, user?.id]);

  const updateForm = (patch: Partial<OnboardingFormState>) => {
    setError(null);
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const currentMeta = STEPS[step - 1];
  const progressPct = Math.round((step / STEPS.length) * 100);

  const handleNext = () => {
    const validationError = validateOnboardingStep(step, form);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setStep((prev) => Math.min(STEPS.length, prev + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSkip = () => {
    setError(null);
    if (step < STEPS.length) {
      setStep((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      void handleComplete();
    }
  };

  const handleComplete = async () => {
    const step1Error = validateOnboardingStep(1, form);
    if (step1Error) {
      setStep(1);
      setError(step1Error);
      return;
    }
    const step2Error = validateOnboardingStep(2, form);
    if (step2Error) {
      setStep(2);
      setError(step2Error);
      return;
    }
    const step3Error = validateOnboardingStep(3, form);
    if (step3Error) {
      setStep(3);
      setError(step3Error);
      return;
    }

    if (!isLive) {
      clearDraft(null);
      navigate("/dashboard");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await accountService.saveCompleteOnboarding({
        preferredUnitSystem:
          form.weightUnit === "lbs" || form.heightUnit === "ft"
            ? "imperial"
            : "metric",
        profile: {
          full_name: form.fullName.trim(),
          date_of_birth: form.dateOfBirth || null,
          age_years: calculateAgeFromDob(form.dateOfBirth),
          gender: form.gender || null,
          height_cm: resolveHeightCm(form),
          weight_kg: resolveWeightKg(form.weightValue, form.weightUnit),
          target_weight_kg: resolveWeightKg(
            form.targetWeightValue,
            form.weightUnit,
          ),
          experience_level: form.experienceLevel || null,
          fitness_goals: form.fitnessGoals,
          goal_focus: form.fitnessGoals[0] ?? null,
          weekly_days:
            form.availableWorkoutDays.length > 0
              ? form.availableWorkoutDays.length
              : 4,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        lifestyle: {
          occupation: form.occupation.trim() || null,
          working_hours_per_week: form.workingHours.trim()
            ? Number(form.workingHours)
            : null,
          daily_activity_level: form.dailyActivityLevel || null,
          preferred_workout_time: form.preferredWorkoutTime || null,
          available_workout_duration_min: form.availableWorkoutDurationMin,
          available_workout_days: form.availableWorkoutDays,
          workout_environment: form.workoutEnvironment || null,
        },
        nutritionPreferences: {
          diet_type: form.dietType || null,
          food_allergies: parseTagList(form.foodAllergiesText),
          dietary_restrictions: form.dietaryRestrictions,
          food_preferences: form.foodPreferences.trim() || null,
        },
        safetyProfile: {
          injuries: form.injuries.trim() || null,
          exercise_limitations: form.exerciseLimitations.trim() || null,
          health_restrictions: form.healthRestrictions.trim() || null,
        },
      });
      if (form.gender) {
        saveStoredProfileGender(form.gender, user?.id);
      }
      clearDraft(user?.id);
      navigate("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save your profile. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loadingExisting) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading your profile…</span>
        </div>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-3xl px-6 py-12 md:py-16">
      <div className="mb-8">
        <div className="flex items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>
            Step{" "}
            <span className="font-mono tabular-nums text-foreground">
              {step}
            </span>{" "}
            of <span className="font-mono tabular-nums">{STEPS.length}</span>
          </span>
          <span className="font-mono tabular-nums">{progressPct}% complete</span>
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground">
          Build your personal fitness profile.
        </h1>

        {/* Progress Bar */}
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Clickable Step Indicators */}
        <div className="mt-4 grid grid-cols-6 gap-1.5">
          {STEPS.map((s) => (
            <button
              key={s.number}
              type="button"
              disabled={s.number > step && step <= 3}
              onClick={() => {
                if (s.number < step || step > 3) {
                  setError(null);
                  setStep(s.number);
                }
              }}
              aria-label={`Step ${s.number}: ${s.title}`}
              className={cn(
                "truncate rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:cursor-default",
                s.number === step
                  ? "bg-accent text-accent-foreground"
                  : s.number < step
                    ? "text-primary hover:bg-muted"
                    : "text-muted-foreground",
              )}
            >
              {s.number}. {s.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {!isLive && (
        <PreviewNotice
          className="mb-6"
          description="You are viewing onboarding without an active Supabase session. Connect Supabase and sign in to save your profile permanently."
        />
      )}

      <Card className="animate-fade-up">
        <CardHeader className="border-b border-border pb-5">
          <CardTitle className="text-xl">{currentMeta.title}</CardTitle>
          <CardDescription>{currentMeta.subtitle}</CardDescription>
        </CardHeader>

        <CardContent className="pt-6">
          {step === 1 && <PersonalInfoStep state={form} onChange={updateForm} />}
          {step === 2 && <ExperienceStep state={form} onChange={updateForm} />}
          {step === 3 && <GoalsStep state={form} onChange={updateForm} />}
          {step === 4 && <LifestyleStep state={form} onChange={updateForm} />}
          {step === 5 && <NutritionStep state={form} onChange={updateForm} />}
          {step === 6 && <SafetyStep state={form} onChange={updateForm} />}

          {error && (
            <p className="mt-5 text-xs font-medium text-destructive" role="alert">
              {error}
            </p>
          )}
        </CardContent>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-6 py-4">
          <Button
            type="button"
            variant="ghost"
            disabled={step === 1 || saving}
            onClick={() => {
              setError(null);
              setStep((s) => Math.max(1, s - 1));
            }}
          >
            <ArrowLeft />
            Back
          </Button>

          <div className="flex items-center gap-2">
            {currentMeta.skippable && (
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={handleSkip}
              >
                {step === STEPS.length ? "Skip & finish" : "Skip for now"}
              </Button>
            )}

            {step < STEPS.length ? (
              <Button type="button" onClick={handleNext}>
                Continue
                <ArrowRight />
              </Button>
            ) : (
              <Button
                type="button"
                disabled={saving}
                onClick={() => void handleComplete()}
              >
                {saving && <Loader2 className="animate-spin" />}
                {isLive ? "Complete profile" : "Finish preview"}
                <ArrowRight />
              </Button>
            )}
          </div>
        </div>
      </Card>
    </section>
  );
}
