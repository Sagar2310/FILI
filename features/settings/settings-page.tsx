import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { PreviewNotice } from "@/components/ui/preview-notice";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import type { Theme } from "@/hooks/use-theme";
import { accountService } from "@/services/account.service";
import type { PrivacyLevel } from "@/types/database";

interface SettingsPageProps {
  theme: Theme;
  onToggleTheme: () => void;
}

export default function SettingsPage({
  theme,
  onToggleTheme,
}: SettingsPageProps) {
  const { user, isConfigured } = useAuth();
  const isLive = Boolean(user && isConfigured);

  const [metricUnits, setMetricUnits] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(true);
  const [workoutReminders, setWorkoutReminders] = useState(false);
  const [privacyLevel, setPrivacyLevel] = useState<PrivacyLevel>("private");

  const [loading, setLoading] = useState(isLive);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isLive) {
      return;
    }
    let mounted = true;
    setLoading(true);
    setError(null);

    accountService
      .getSnapshot()
      .then(({ preferences, settings }) => {
        if (!mounted) {
          return;
        }
        if (preferences) {
          setMetricUnits(preferences.unit_system === "metric");
          setWeeklyDigest(preferences.weekly_digest_enabled);
          setWorkoutReminders(preferences.workout_reminders_enabled);
        }
        if (settings) {
          setPrivacyLevel(settings.privacy_level);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Unable to load settings.");
        }
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [isLive]);

  const handleSave = async () => {
    setError(null);
    setSavedNotice(null);

    if (!isLive) {
      setSavedNotice("Saved locally in preview mode.");
      return;
    }

    setSaving(true);
    try {
      await Promise.all([
        accountService.updatePreferences({
          unit_system: metricUnits ? "metric" : "imperial",
          theme_preference: theme,
          weekly_digest_enabled: weeklyDigest,
          workout_reminders_enabled: workoutReminders,
        }),
        accountService.updateAccountSettings({
          privacy_level: privacyLevel,
        }),
      ]);
      setSavedNotice("Preferences and account settings saved to Supabase.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure appearance, measurement units, reminders, and privacy.
        </p>
      </div>

      {!isLive && (
        <PreviewNotice description="Theme preference persists locally in your browser. Sign in with Supabase connected to sync preferences and account settings." />
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading your settings…</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Appearance &amp; units</CardTitle>
                <CardDescription>
                  Adjust how FILI displays interfaces and numeric metrics.
                </CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                <div className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <Label htmlFor="pref-dark">Dark mode</Label>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Switch between calibrated light and dark surfaces.
                    </p>
                  </div>
                  <Switch
                    id="pref-dark"
                    checked={theme === "dark"}
                    onCheckedChange={onToggleTheme}
                  />
                </div>

                <div className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <Label htmlFor="pref-units">Metric units (kg / cm)</Label>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Toggle between metric and imperial display preferences.
                    </p>
                  </div>
                  <Switch
                    id="pref-units"
                    checked={metricUnits}
                    onCheckedChange={setMetricUnits}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Reminders &amp; privacy</CardTitle>
                <CardDescription>
                  Control account privacy and future notification scheduling.
                </CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                <div className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <Label htmlFor="pref-digest">Weekly progress summary</Label>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Receive a quiet Sunday overview once email delivery is enabled.
                    </p>
                  </div>
                  <Switch
                    id="pref-digest"
                    checked={weeklyDigest}
                    onCheckedChange={setWeeklyDigest}
                  />
                </div>

                <div className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <Label htmlFor="pref-reminders">Workout session reminders</Label>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Optional nudges on planned training days.
                    </p>
                  </div>
                  <Switch
                    id="pref-reminders"
                    checked={workoutReminders}
                    onCheckedChange={setWorkoutReminders}
                  />
                </div>

                <div className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <Label htmlFor="pref-privacy">Keep profile private</Label>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Restrict visibility strictly to your authenticated account.
                    </p>
                  </div>
                  <Switch
                    id="pref-privacy"
                    checked={privacyLevel === "private"}
                    onCheckedChange={(checked) =>
                      setPrivacyLevel(checked ? "private" : "friends")
                    }
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {error && (
            <p className="text-xs font-medium text-destructive" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {isLive ? "Save settings" : "Save preview preferences"}
            </Button>
            {savedNotice && (
              <span className="text-xs font-medium text-primary" role="status">
                {savedNotice}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
