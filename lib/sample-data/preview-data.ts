/**
 * SAMPLE DATA FOR UI PREVIEWS ONLY.
 *
 * This module is strictly isolated from `services/` and `lib/supabase/`.
 * Every value below exists solely to populate visual layouts during Module 2.
 * Remove or replace with real Supabase queries once backend modules are built.
 */

export const FILI_MEDIA = {
  heroAthlete: "/src/assets/images/hero_fili_athlete_1798108848354.jpg",
  strengthStudio: "/src/assets/images/feature_strength_studio_1798108849693.jpg",
  nutritionMeal: "/src/assets/images/feature_nutrition_meal_1798108848771.jpg",
  recoveryRun: "/src/assets/images/feature_recovery_run_1798108850305.jpg",
  aiCoachStudio: "/src/assets/images/ai_coach_portrait_1798108849041.jpg",
} as const;

export interface SampleWorkoutDay {
  id: string;
  day: string;
  title: string;
  focus: string;
  durationMin: number;
  exercises: Array<{
    id: string;
    name: string;
    sets: number;
    reps: string;
    loadKg: string;
    restSec: number;
    completed: boolean;
  }>;
}

export const SAMPLE_WORKOUT_PLAN: SampleWorkoutDay[] = [
  {
    id: "mon",
    day: "Monday",
    title: "Upper Body Strength",
    focus: "Compound push & pull",
    durationMin: 55,
    exercises: [
      { id: "e1", name: "Barbell Bench Press", sets: 4, reps: "6–8", loadKg: "72.5 kg", restSec: 150, completed: true },
      { id: "e2", name: "Weighted Pull-Up", sets: 4, reps: "6–8", loadKg: "+10 kg", restSec: 150, completed: true },
      { id: "e3", name: "Incline Dumbbell Press", sets: 3, reps: "10–12", loadKg: "24 kg", restSec: 90, completed: false },
      { id: "e4", name: "Chest-Supported Row", sets: 3, reps: "10–12", loadKg: "48 kg", restSec: 90, completed: false },
      { id: "e5", name: "Lateral Raise", sets: 3, reps: "15", loadKg: "10 kg", restSec: 60, completed: false },
    ],
  },
  {
    id: "wed",
    day: "Wednesday",
    title: "Lower Body Power",
    focus: "Squat & posterior chain",
    durationMin: 60,
    exercises: [
      { id: "e6", name: "Back Squat", sets: 4, reps: "5", loadKg: "105 kg", restSec: 180, completed: false },
      { id: "e7", name: "Romanian Deadlift", sets: 3, reps: "8", loadKg: "85 kg", restSec: 120, completed: false },
      { id: "e8", name: "Walking Lunges", sets: 3, reps: "12 / leg", loadKg: "18 kg", restSec: 90, completed: false },
      { id: "e9", name: "Standing Calf Raise", sets: 4, reps: "15", loadKg: "60 kg", restSec: 60, completed: false },
    ],
  },
  {
    id: "fri",
    day: "Friday",
    title: "Conditioning & Mobility",
    focus: "Aerobic base & hips",
    durationMin: 45,
    exercises: [
      { id: "e10", name: "Zone 2 Tempo Run", sets: 1, reps: "30 min", loadKg: "5:25 / km", restSec: 0, completed: false },
      { id: "e11", name: "Thoracic Rotation Flow", sets: 2, reps: "10 / side", loadKg: "Bodyweight", restSec: 30, completed: false },
      { id: "e12", name: "90/90 Hip Switches", sets: 2, reps: "12 / side", loadKg: "Bodyweight", restSec: 30, completed: false },
    ],
  },
];

export interface SampleMeal {
  id: string;
  slot: "Breakfast" | "Lunch" | "Dinner" | "Snack";
  name: string;
  time: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export const SAMPLE_NUTRITION_TARGETS = {
  calories: 2450,
  proteinG: 175,
  carbsG: 260,
  fatG: 75,
  waterL: 3.0,
};

export const SAMPLE_MEALS: SampleMeal[] = [
  {
    id: "m1",
    slot: "Breakfast",
    name: "Greek Yogurt, Oats & Mixed Berries",
    time: "07:45",
    calories: 520,
    proteinG: 38,
    carbsG: 62,
    fatG: 12,
  },
  {
    id: "m2",
    slot: "Lunch",
    name: "Seared Wild Salmon & Black Rice Bowl",
    time: "12:30",
    calories: 690,
    proteinG: 48,
    carbsG: 68,
    fatG: 24,
  },
  {
    id: "m3",
    slot: "Snack",
    name: "Roasted Almonds & Honeycrisp Apple",
    time: "16:00",
    calories: 260,
    proteinG: 8,
    carbsG: 29,
    fatG: 14,
  },
  {
    id: "m4",
    slot: "Dinner",
    name: "Grilled Chicken, Quinoa & Greens",
    time: "19:15",
    calories: 640,
    proteinG: 56,
    carbsG: 58,
    fatG: 16,
  },
];

export interface SampleHabit {
  id: string;
  title: string;
  detail: string;
  completed: boolean;
}

export const SAMPLE_HABITS: SampleHabit[] = [
  { id: "h1", title: "Morning sunlight walk", detail: "15 minutes before screens", completed: true },
  { id: "h2", title: "Hit protein target", detail: "175 g daily minimum", completed: true },
  { id: "h3", title: "Hydration goal", detail: "3.0 L water throughout the day", completed: false },
  { id: "h4", title: "Evening mobility block", detail: "10 minutes shoulders & hips", completed: false },
  { id: "h5", title: "Devices off before bed", detail: "45 minutes wind-down window", completed: false },
];

export const SAMPLE_DASHBOARD_METRICS = [
  { label: "Weekly Sessions", value: "4 / 5", note: "Sample week target" },
  { label: "Active Calories", value: "2,110", note: "kcal logged today" },
  { label: "Sleep Duration", value: "7h 38m", note: "7-day rolling avg" },
  { label: "Resting Heart Rate", value: "54 bpm", note: "Morning baseline" },
];

export const SAMPLE_PROGRESS_WEEKLY_VOLUME = [
  { week: "W1", volumeKg: 11200, sessions: 3 },
  { week: "W2", volumeKg: 12450, sessions: 4 },
  { week: "W3", volumeKg: 13100, sessions: 4 },
  { week: "W4", volumeKg: 12800, sessions: 4 },
  { week: "W5", volumeKg: 14150, sessions: 5 },
  { week: "W6", volumeKg: 14900, sessions: 5 },
];

export const SAMPLE_PROGRESS_WEIGHT_SLEEP = [
  { day: "Mon", weightKg: 74.6, sleepHrs: 7.4 },
  { day: "Tue", weightKg: 74.5, sleepHrs: 7.8 },
  { day: "Wed", weightKg: 74.4, sleepHrs: 6.9 },
  { day: "Thu", weightKg: 74.3, sleepHrs: 7.6 },
  { day: "Fri", weightKg: 74.2, sleepHrs: 8.1 },
  { day: "Sat", weightKg: 74.1, sleepHrs: 7.9 },
  { day: "Sun", weightKg: 74.0, sleepHrs: 7.5 },
];

export const SAMPLE_COACH_PROMPTS = [
  "Adjust my Thursday workout around mild lower-back fatigue",
  "Suggest a 500 kcal post-workout dinner high in protein",
  "How should I pace a 30-minute Zone 2 morning run?",
  "Build a 10-minute evening mobility sequence for desk stiffness",
];

export const SAMPLE_COACH_THREAD = [
  {
    id: "c1",
    role: "user" as const,
    text: "How should I structure my upper body warm-up before bench pressing 72.5 kg?",
  },
  {
    id: "c2",
    role: "coach" as const,
    text: "Preview example response: Spend 4 minutes on scapular mobility (band pull-aparts and wall slides), then ramp up across 3 submaximal bar sets—empty bar for 10 reps, 45 kg for 6 reps, and 60 kg for 3 reps—with 60 seconds rest before your first working set.",
  },
];

export const SAMPLE_USER_PROFILE = {
  fullName: "Arjun Mehta",
  email: "arjun@example.com",
  gender: "male" as const,
  goalFocus: "Strength & Lean Conditioning",
  experienceLevel: "Intermediate",
  heightCm: 178,
  weightKg: 74.2,
  targetWeightKg: 73.0,
  weeklyDays: 5,
  timezone: "Asia/Kolkata",
};

export const SAMPLE_RECENT_ACTIVITY = [
  { date: "Today", entry: "Logged Greek Yogurt & Oats breakfast", category: "Nutrition", amount: "520 kcal" },
  { date: "Today", entry: "Completed 2 of 5 sets on Upper Body Strength", category: "Workout", amount: "Active" },
  { date: "Yesterday", entry: "Morning sleep & resting HR check-in", category: "Health", amount: "7h 38m" },
  { date: "Yesterday", entry: "Zone 2 outdoor coastal run", category: "Conditioning", amount: "6.4 km" },
];
