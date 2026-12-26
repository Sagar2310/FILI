import { z } from "zod";

export const GenerateWorkoutRequestSchema = z.object({
  planName: z.string().trim().min(2).max(120).optional(),
  goalFocus: z.string().trim().min(1).max(80),
  fitnessGoals: z.array(z.string().trim().max(80)).max(8).default([]),
  experienceLevel: z.enum(["beginner", "intermediate", "advanced"]),
  availableDays: z
    .array(z.enum(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]))
    .min(1)
    .max(7),
  durationMinutes: z.number().int().min(15).max(120),
  workoutEnvironment: z.enum(["gym", "home", "hybrid"]),
  equipment: z.array(z.string().trim().max(40)).max(12).default([]),
  injuries: z.string().trim().max(500).default(""),
  exerciseLimitations: z.string().trim().max(500).default(""),
  healthRestrictions: z.string().trim().max(500).default(""),
  customNotes: z.string().trim().max(400).default(""),
});

export type GenerateWorkoutRequest = z.infer<typeof GenerateWorkoutRequestSchema>;

export const GeneratedExerciseSchema = z.object({
  exerciseId: z.string().trim().min(1).max(80),
  exerciseName: z.string().trim().min(2).max(120),
  targetMuscle: z.string().trim().min(2).max(80),
  secondaryMuscles: z.array(z.string().trim().max(60)).max(6),
  equipment: z.enum([
    "barbell",
    "dumbbell",
    "bodyweight",
    "machine",
    "cable",
    "band",
    "cardio",
  ]),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  sets: z.number().int().min(1).max(6),
  reps: z.string().trim().min(1).max(40),
  restSec: z.number().int().min(0).max(240),
  instructions: z.string().trim().min(10).max(600),
  selectionReason: z.string().trim().min(6).max(320),
  alternatives: z.array(z.string().trim().max(80)).max(5),
});

export const GeneratedDaySchema = z.object({
  dayOrder: z.number().int().min(1).max(7),
  dayLabel: z.enum(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]),
  title: z.string().trim().min(2).max(120),
  focus: z.string().trim().min(2).max(140),
  isRecoveryDay: z.boolean(),
  estimatedDurationMin: z.number().int().min(0).max(150),
  warmupGuidance: z.string().trim().min(5).max(400),
  cooldownGuidance: z.string().trim().min(5).max(400),
  exercises: z.array(GeneratedExerciseSchema).max(8),
});

export const GeneratedWorkoutPlanSchema = z.object({
  name: z.string().trim().min(3).max(120),
  summary: z.string().trim().min(10).max(500),
  safetyNote: z.string().trim().min(10).max(400),
  days: z.array(GeneratedDaySchema).length(7),
});

export type GeneratedWorkoutPlan = z.infer<typeof GeneratedWorkoutPlanSchema>;
export type GeneratedDay = z.infer<typeof GeneratedDaySchema>;
export type GeneratedExercise = z.infer<typeof GeneratedExerciseSchema>;
