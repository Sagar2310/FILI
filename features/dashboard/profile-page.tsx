import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ArrowRight, Camera, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PreviewNotice } from "@/components/ui/preview-notice";
import { useAppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";
import { useProfileGender } from "@/hooks/use-profile-gender";
import { useProfilePhoto } from "@/hooks/use-profile-photo";
import {
  GOAL_LABELS,
  formatHeight,
  formatWeight,
} from "@/lib/onboarding/validation";
import { SAMPLE_USER_PROFILE } from "@/lib/sample-data/preview-data";
import {
  accountService,
  type AccountSnapshot,
} from "@/services/account.service";
import type { Gender } from "@/types/database";

export default function ProfilePage() {
  const { navigate } = useAppRoute();
  const { user, isConfigured } = useAuth();
  const isLive = Boolean(user && isConfigured);
  const { photoUrl, sizeKb, uploadPhoto, removePhoto } = useProfilePhoto(user?.id);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [snapshot, setSnapshot] = useState<AccountSnapshot | null>(null);
  const [loading, setLoading] = useState(isLive);
  const [error, setError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoMessage, setPhotoMessage] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [genderBusy, setGenderBusy] = useState(false);
  const [genderFeedback, setGenderFeedback] = useState<string | null>(null);

  const { gender: activeGender, setGenderPreference } = useProfileGender(
    user?.id,
    isLive ? snapshot?.profile?.gender ?? null : SAMPLE_USER_PROFILE.gender,
  );

  const handlePhotoSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPhotoError(null);
    setPhotoMessage(null);
    setPhotoBusy(true);
    try {
      const result = await uploadPhoto(file);
      setPhotoMessage(`Photo saved locally (${result.sizeKb} KB).`);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "Could not save profile photo.",
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = () => {
    removePhoto();
    setPhotoError(null);
    setPhotoMessage("Profile photo removed.");
  };

  const handleGenderChange = async (next: "male" | "female" | "other") => {
    setGenderFeedback(null);
    setError(null);
    setGenderPreference(next);

    if (!isLive || !snapshot?.profile) {
      setGenderFeedback("Workout photos updated to match your selection.");
      return;
    }

    const dbGender: Gender = next === "other" ? "prefer-not-to-say" : next;
    setGenderBusy(true);
    try {
      const updated = await accountService.updateProfile({
        ...snapshot.profile,
        gender: dbGender,
      });
      setSnapshot((prev) => (prev ? { ...prev, profile: updated } : prev));
      setGenderFeedback("Saved! Workout photos now match your profile.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save gender preference.",
      );
    } finally {
      setGenderBusy(false);
    }
  };

  useEffect(() => {
    if (!isLive) {
      return;
    }
    let mounted = true;
    setLoading(true);
    setError(null);

    accountService
      .getSnapshot()
      .then((data) => {
        if (mounted) {
          setSnapshot(data);
          if (data.profile?.gender) {
            setGenderPreference(data.profile.gender);
          }
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Could not load profile.");
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [isLive, setGenderPreference]);

  const profile = snapshot?.profile;
  const lifestyle = snapshot?.lifestyle;
  const nutrition = snapshot?.nutritionPreferences;
  const safety = snapshot?.safetyProfile;
  const unitSystem = snapshot?.preferences?.unit_system ?? "metric";

  const displayName = isLive
    ? profile?.full_name || "Your FILI Profile"
    : SAMPLE_USER_PROFILE.fullName;
  const displayEmail = isLive ? user?.email : SAMPLE_USER_PROFILE.email;
  const initials = (displayName || displayEmail || "F")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            My Profile
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your personal body baseline, goals, lifestyle, nutrition preferences, and safety context.
          </p>
        </div>
        <Button onClick={() => navigate("/onboarding")}>
          Edit onboarding profile
          <ArrowRight />
        </Button>
      </div>

      {!isLive && (
        <PreviewNotice description="Sample profile shown below. Connect Supabase and sign in to view and update your real onboarding profile." />
      )}

      {error && (
        <p className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading profile…</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-4">
            <CardHeader>
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-accent font-display text-xl font-bold text-accent-foreground">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={`${displayName} avatar`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>
                <div className="min-w-0 space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handlePhotoSelect(e)}
                    className="sr-only"
                    aria-label="Upload profile photo"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={photoBusy}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {photoBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Camera className="h-3.5 w-3.5" />
                      )}
                      {photoUrl ? "Change Photo" : "Upload Photo"}
                    </Button>
                    {photoUrl && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={handleRemovePhoto}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove Photo
                      </Button>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Auto-resized to max 150×150px JPEG (&lt;15 KB){sizeKb != null ? ` · ${sizeKb} KB` : ""}.
                  </p>
                </div>
              </div>
              {photoError && (
                <p className="pt-2 text-xs font-medium text-destructive" role="alert">
                  {photoError}
                </p>
              )}
              {photoMessage && (
                <p className="pt-2 text-xs text-muted-foreground" role="status">
                  {photoMessage}
                </p>
              )}
              <CardTitle className="pt-3">{displayName}</CardTitle>
              <CardDescription>{displayEmail}</CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border border-t border-border text-sm">
              <div className="space-y-2 py-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Gender</span>
                  {genderBusy && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  )}
                </div>
                <div
                  className="grid grid-cols-3 gap-1.5"
                  role="radiogroup"
                  aria-label="Profile gender for workout imagery"
                >
                  {(
                    [
                      { value: "male", label: "Male" },
                      { value: "female", label: "Female" },
                      { value: "other", label: "Other" },
                    ] as const
                  ).map((option) => {
                    const selected = activeGender === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={genderBusy}
                        onClick={() => void handleGenderChange(option.value)}
                        className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer disabled:opacity-60 ${
                          selected
                            ? "border-primary bg-primary text-primary-foreground shadow-sm"
                            : "border-border bg-muted/40 text-muted-foreground hover:border-foreground/20 hover:text-foreground"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                {genderFeedback && (
                  <p className="text-[11px] text-primary" role="status">
                    {genderFeedback}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-muted-foreground">Age</span>
                <span className="font-mono tabular-nums text-foreground">
                  {isLive
                    ? profile?.age_years != null
                      ? `${profile.age_years} yrs`
                      : "Not set"
                    : "29 yrs"}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-muted-foreground">Height</span>
                <span className="font-mono tabular-nums text-foreground">
                  {isLive
                    ? formatHeight(profile?.height_cm ?? null, unitSystem)
                    : `${SAMPLE_USER_PROFILE.heightCm} cm`}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-muted-foreground">Weight</span>
                <span className="font-mono tabular-nums text-foreground">
                  {isLive
                    ? formatWeight(profile?.weight_kg ?? null, unitSystem)
                    : `${SAMPLE_USER_PROFILE.weightKg} kg`}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-muted-foreground">Target weight</span>
                <span className="font-mono tabular-nums text-foreground">
                  {isLive
                    ? formatWeight(profile?.target_weight_kg ?? null, unitSystem)
                    : `${SAMPLE_USER_PROFILE.targetWeightKg} kg`}
                </span>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6 lg:col-span-8">
            <Card>
              <CardHeader>
                <CardTitle>Experience &amp; goals</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <span className="text-muted-foreground">Fitness experience</span>
                  <span className="font-medium capitalize text-foreground">
                    {isLive
                      ? profile?.experience_level ?? "Not set"
                      : SAMPLE_USER_PROFILE.experienceLevel}
                  </span>
                </div>
                <div>
                  <p className="text-muted-foreground">Selected goals</p>
                  <p className="mt-1 font-medium text-foreground">
                    {isLive
                      ? profile?.fitness_goals.length
                        ? profile.fitness_goals
                            .map((g) => GOAL_LABELS[g] ?? g)
                            .join(" · ")
                        : "No goals selected yet"
                      : SAMPLE_USER_PROFILE.goalFocus}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Lifestyle &amp; schedule</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">Occupation</p>
                  <p className="mt-0.5 font-medium text-foreground">
                    {isLive ? lifestyle?.occupation || "Not set" : "Product designer"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Working hours</p>
                  <p className="mt-0.5 font-mono tabular-nums text-foreground">
                    {isLive
                      ? lifestyle?.working_hours_per_week != null
                        ? `${lifestyle.working_hours_per_week} hrs / week`
                        : "Not set"
                      : "40 hrs / week"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Daily activity</p>
                  <p className="mt-0.5 font-medium capitalize text-foreground">
                    {isLive
                      ? lifestyle?.daily_activity_level?.replace("-", " ") || "Not set"
                      : "Lightly active"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Preferred time &amp; setting</p>
                  <p className="mt-0.5 font-medium capitalize text-foreground">
                    {isLive
                      ? `${lifestyle?.preferred_workout_time || "Flexible"} · ${lifestyle?.workout_environment || "Not set"}`
                      : "Morning · Gym"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Available duration</p>
                  <p className="mt-0.5 font-mono tabular-nums text-foreground">
                    {isLive
                      ? lifestyle?.available_workout_duration_min != null
                        ? `${lifestyle.available_workout_duration_min} min`
                        : "Not set"
                      : "55 min"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Available days</p>
                  <p className="mt-0.5 font-medium text-foreground">
                    {isLive
                      ? lifestyle?.available_workout_days.length
                        ? lifestyle.available_workout_days.join(", ")
                        : "Not set"
                      : "Mon, Tue, Thu, Fri, Sat"}
                  </p>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Nutrition preferences</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Dietary pattern</p>
                    <p className="mt-0.5 font-medium capitalize text-foreground">
                      {isLive ? nutrition?.diet_type || "Not set" : "Eggetarian"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Allergies</p>
                    <p className="mt-0.5 text-foreground">
                      {isLive
                        ? nutrition?.food_allergies.length
                          ? nutrition.food_allergies.join(", ")
                          : "None listed"
                        : "None listed"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Restrictions</p>
                    <p className="mt-0.5 text-foreground">
                      {isLive
                        ? nutrition?.dietary_restrictions.length
                          ? nutrition.dietary_restrictions.join(", ")
                          : "None listed"
                        : "Low sodium"}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Safety notes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Injuries</p>
                    <p className="mt-0.5 text-foreground">
                      {isLive ? safety?.injuries || "None reported" : "None reported"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Exercise limitations</p>
                    <p className="mt-0.5 text-foreground">
                      {isLive
                        ? safety?.exercise_limitations || "None reported"
                        : "None reported"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Health restrictions</p>
                    <p className="mt-0.5 text-foreground">
                      {isLive
                        ? safety?.health_restrictions || "None reported"
                        : "None reported"}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
