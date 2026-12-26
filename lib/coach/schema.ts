import { z } from "zod";

export const CoachCategorySchema = z.enum([
  "general",
  "nutrition",
  "workout",
  "progress",
  "substitution",
  "safety_referral",
]);

export type CoachCategory = z.infer<typeof CoachCategorySchema>;

export const CoachHistoryTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(2000),
});

export type CoachHistoryTurn = z.infer<typeof CoachHistoryTurnSchema>;

export const CoachContextSchema = z.object({
  todayDate: z.string().max(20).optional(),
  profile: z
    .object({
      firstName: z.string().max(80).nullable().optional(),
      ageYears: z.number().int().min(10).max(120).nullable().optional(),
      gender: z.string().max(40).nullable().optional(),
      heightCm: z.number().nullable().optional(),
      weightKg: z.number().nullable().optional(),
      targetWeightKg: z.number().nullable().optional(),
      goalFocus: z.string().max(80).nullable().optional(),
      fitnessGoals: z.array(z.string().max(80)).max(10).default([]),
      experienceLevel: z.string().max(40).nullable().optional(),
    })
    .nullable()
    .optional(),
  lifestyle: z
    .object({
      dailyActivityLevel: z.string().max(50).nullable().optional(),
      preferredWorkoutTime: z.string().max(40).nullable().optional(),
      availableDurationMin: z.number().nullable().optional(),
      availableDays: z.array(z.string().max(20)).max(7).default([]),
      workoutEnvironment: z.string().max(40).nullable().optional(),
    })
    .nullable()
    .optional(),
  nutritionPreferences: z
    .object({
      dietType: z.string().max(40).nullable().optional(),
      foodAllergies: z.array(z.string().max(60)).max(20).default([]),
      dietaryRestrictions: z.array(z.string().max(80)).max(20).default([]),
      foodPreferences: z.string().max(400).nullable().optional(),
    })
    .nullable()
    .optional(),
  safetyProfile: z
    .object({
      injuries: z.string().max(400).nullable().optional(),
      exerciseLimitations: z.string().max(400).nullable().optional(),
      healthRestrictions: z.string().max(400).nullable().optional(),
    })
    .nullable()
    .optional(),
  targets: z
    .object({
      calorieTarget: z.number().nullable().optional(),
      proteinTargetG: z.number().nullable().optional(),
      carbsTargetG: z.number().nullable().optional(),
      fatTargetG: z.number().nullable().optional(),
      waterTargetMl: z.number().nullable().optional(),
      weeklyWorkoutTarget: z.number().nullable().optional(),
    })
    .nullable()
    .optional(),
  activeWorkoutPlan: z
    .object({
      name: z.string().max(120),
      goalFocus: z.string().max(80),
      daysPerWeek: z.number(),
      todayTitle: z.string().max(120).nullable().optional(),
      todayIsRecovery: z.boolean().optional(),
      todayExercises: z
        .array(
          z.object({
            name: z.string().max(120),
            sets: z.number(),
            reps: z.string().max(40),
            targetMuscle: z.string().max(60),
          }),
        )
        .max(10)
        .default([]),
    })
    .nullable()
    .optional(),
  activeMealPlan: z
    .object({
      name: z.string().max(120),
      scope: z.string().max(20),
      dietType: z.string().max(40),
      calorieTarget: z.number(),
      proteinTargetG: z.number(),
      todayMealsSummary: z.array(z.string().max(160)).max(12).default([]),
    })
    .nullable()
    .optional(),
  dailyTracking: z
    .object({
      caloriesConsumedToday: z.number().nullable().optional(),
      proteinConsumedTodayG: z.number().nullable().optional(),
      waterConsumedTodayMl: z.number().nullable().optional(),
      todayMealEntriesCount: z.number().optional(),
      todayWorkoutStatus: z.string().max(40).nullable().optional(),
      workoutsCompletedLast7Days: z.number().optional(),
      workoutsCompletedLast30Days: z.number().optional(),
      totalTrainingMinLast7Days: z.number().optional(),
      avgSleepHoursLast7Days: z.number().nullable().optional(),
      latestWeightKg: z.number().nullable().optional(),
      weightDelta7dKg: z.number().nullable().optional(),
      weightDelta30dKg: z.number().nullable().optional(),
    })
    .nullable()
    .optional(),
});

export type CoachContext = z.infer<typeof CoachContextSchema>;

export const CoachChatRequestSchema = z.object({
  message: z.string().trim().min(1, "Enter a message.").max(1200),
  history: z.array(CoachHistoryTurnSchema).max(12).default([]),
  context: CoachContextSchema.nullable().optional(),
  stream: z.boolean().optional(),
});

export type CoachChatRequest = z.infer<typeof CoachChatRequestSchema>;

export const CoachChatResponseSchema = z.object({
  reply: z.string().trim().min(5).max(3200),
  category: CoachCategorySchema,
  safetyFlag: z.boolean(),
  professionalReferral: z.string().trim().max(500).nullable().optional(),
  actionableTips: z.array(z.string().trim().max(240)).max(4).default([]),
  usedContext: z.array(z.string().trim().max(100)).max(10).default([]),
});

export type CoachChatResponse = z.infer<typeof CoachChatResponseSchema>;
