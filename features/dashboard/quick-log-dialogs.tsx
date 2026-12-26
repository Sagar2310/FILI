import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { lbsToKg } from "@/lib/onboarding/validation";
import type { UnitSystem } from "@/types/database";

interface LogMealDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isLive: boolean;
  onSubmit: (payload: {
    mealSlot: "breakfast" | "lunch" | "dinner" | "snack";
    title: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  }) => Promise<void>;
}

export function LogMealDialog({
  open,
  onOpenChange,
  isLive,
  onSubmit,
}: LogMealDialogProps) {
  const [mealSlot, setMealSlot] = useState<"breakfast" | "lunch" | "dinner" | "snack">("lunch");
  const [title, setTitle] = useState("");
  const [calories, setCalories] = useState("");
  const [proteinG, setProteinG] = useState("");
  const [carbsG, setCarbsG] = useState("");
  const [fatG, setFatG] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 2) {
      setError("Enter a meal name.");
      return;
    }
    const calNum = Number(calories);
    if (!Number.isFinite(calNum) || calNum < 0 || calNum > 6000) {
      setError("Enter valid calories between 0 and 6,000.");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        mealSlot,
        title: title.trim(),
        calories: calNum,
        proteinG: Number(proteinG) || 0,
        carbsG: Number(carbsG) || 0,
        fatG: Number(fatG) || 0,
      });
      setTitle("");
      setCalories("");
      setProteinG("");
      setCarbsG("");
      setFatG("");
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save meal.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Log a meal</DialogTitle>
          <DialogDescription>
            {isLive
              ? "Saves directly to your private meal log in Supabase."
              : "Preview mode: adds to local session memory only."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-2 sm:col-span-1">
              <Label htmlFor="qm-slot">Meal slot</Label>
              <select
                id="qm-slot"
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
                <option value="dinner">Dinner</option>
                <option value="snack">Snack</option>
              </select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="qm-title">Meal description</Label>
              <Input
                id="qm-title"
                placeholder="e.g., Grilled chicken & quinoa"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="qm-cal">Calories</Label>
              <Input id="qm-cal" type="number" min="0" placeholder="kcal" value={calories} onChange={(e) => setCalories(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="qm-pro">Protein (g)</Label>
              <Input id="qm-pro" type="number" min="0" step="0.1" placeholder="g" value={proteinG} onChange={(e) => setProteinG(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="qm-carb">Carbs (g)</Label>
              <Input id="qm-carb" type="number" min="0" step="0.1" placeholder="g" value={carbsG} onChange={(e) => setCarbsG(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="qm-fat">Fat (g)</Label>
              <Input id="qm-fat" type="number" min="0" step="0.1" placeholder="g" value={fatG} onChange={(e) => setFatG(e.target.value)} />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-destructive" role="alert">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="animate-spin" />}
              Save meal
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface LogWaterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isLive: boolean;
  onSubmit: (amountMl: number) => Promise<void>;
}

export function LogWaterDialog({
  open,
  onOpenChange,
  isLive,
  onSubmit,
}: LogWaterDialogProps) {
  const [amountMl, setAmountMl] = useState("250");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const val = Number(amountMl);
    if (!Number.isFinite(val) || val <= 0 || val > 4000) {
      setError("Enter an amount between 1 ml and 4,000 ml.");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(val);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record water.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record water intake</DialogTitle>
          <DialogDescription>
            {isLive
              ? "Adds a hydration entry to today's Supabase log."
              : "Preview mode: updates local session state only."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[250, 350, 500, 750, 1000].map((preset) => (
              <Button
                key={preset}
                type="button"
                variant={Number(amountMl) === preset ? "default" : "outline"}
                size="sm"
                onClick={() => setAmountMl(String(preset))}
              >
                +{preset} ml
              </Button>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="qw-amount">Custom amount (ml)</Label>
            <Input
              id="qw-amount"
              type="number"
              min="1"
              max="4000"
              value={amountMl}
              onChange={(e) => setAmountMl(e.target.value)}
            />
          </div>
          {error && (
            <p className="text-xs font-medium text-destructive" role="alert">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="animate-spin" />}
              Record water
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface LogWeightDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unitSystem: UnitSystem;
  isLive: boolean;
  onSubmit: (payload: { weightKg: number; notes?: string }) => Promise<void>;
}

export function LogWeightDialog({
  open,
  onOpenChange,
  unitSystem,
  isLive,
  onSubmit,
}: LogWeightDialogProps) {
  const [value, setValue] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const labelUnit = unitSystem === "imperial" ? "lbs" : "kg";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) {
      setError(`Enter a valid weight in ${labelUnit}.`);
      return;
    }
    const weightKg = unitSystem === "imperial" ? lbsToKg(num) : num;
    if (weightKg < 20 || weightKg > 400) {
      setError("Weight value is outside valid bounds.");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({ weightKg, notes: notes.trim() || undefined });
      setValue("");
      setNotes("");
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record weight.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record body weight</DialogTitle>
          <DialogDescription>
            {isLive
              ? "Logs today's measurement and updates your current profile weight."
              : "Preview mode: updates local session state only."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="qwt-val">Weight ({labelUnit})</Label>
            <Input
              id="qwt-val"
              type="number"
              step="0.1"
              placeholder={unitSystem === "imperial" ? "e.g., 163.5" : "e.g., 74.2"}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="qwt-notes">
              Notes{" "}
              <span className="text-xs font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>
            <Textarea
              id="qwt-notes"
              placeholder="e.g., Morning fasted weigh-in"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          {error && (
            <p className="text-xs font-medium text-destructive" role="alert">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="animate-spin" />}
              Save weight
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
