import { z } from "zod";

export const DietTypeSchema = z.enum([
  "vegetarian",
  "non-vegetarian",
  "vegan",
  "eggetarian",
]);

export const MealSlotSchema = z.enum(["breakfast", "lunch", "snack", "dinner"]);

export const WeekdaySchema = z.enum([
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
]);

export const GenerateMealPlanRequestSchema = z.object({
  planName: z.string().trim().min(2).max(120).optional(),
  scope: z.enum(["daily", "weekly"]),
  dietType: DietTypeSchema,
  goalFocus: z.string().trim().min(1).max(80),
  calorieTarget: z.number().int().min(1000).max(6000),
  proteinTargetG: z.number().int().min(30).max(400),
  carbsTargetG: z.number().int().min(30).max(900),
  fatTargetG: z.number().int().min(20).max(300),
  foodAllergies: z.array(z.string().trim().max(60)).max(20).default([]),
  dietaryRestrictions: z.array(z.string().trim().max(80)).max(20).default([]),
  foodPreferences: z.string().trim().max(500).default(""),
  scheduleNote: z.string().trim().max(400).default(""),
  preferAffordableIndian: z.boolean().default(true),
  preferredDayLabel: WeekdaySchema.optional(),
});

export type GenerateMealPlanRequest = z.infer<
  typeof GenerateMealPlanRequestSchema
>;

export const GeneratedMealItemSchema = z.object({
  mealSlot: MealSlotSchema,
  foodId: z.string().trim().max(80).nullable().optional(),
  name: z.string().trim().min(2).max(140),
  servingSize: z.string().trim().min(1).max(120),
  calories: z.number().min(0).max(3000),
  proteinG: z.number().min(0).max(250),
  carbsG: z.number().min(0).max(400),
  fatG: z.number().min(0).max(200),
  source: z.string().trim().min(2).max(160),
  selectionReason: z.string().trim().min(6).max(320),
  alternatives: z.array(z.string().trim().max(120)).max(4).default([]),
  preparationNote: z.string().trim().max(260).default(""),
});

export const GeneratedMealDaySchema = z.object({
  dayOrder: z.number().int().min(1).max(7),
  dayLabel: WeekdaySchema,
  title: z.string().trim().min(2).max(120),
  nutritionNote: z.string().trim().min(5).max(360),
  items: z.array(GeneratedMealItemSchema).min(3).max(14),
});

export const GeneratedMealPlanSchema = z.object({
  name: z.string().trim().min(3).max(120),
  scope: z.enum(["daily", "weekly"]),
  summary: z.string().trim().min(10).max(500),
  nutritionGuidance: z.string().trim().min(10).max(420),
  days: z.array(GeneratedMealDaySchema).min(1).max(7),
});

export type GeneratedMealItem = z.infer<typeof GeneratedMealItemSchema>;
export type GeneratedMealDay = z.infer<typeof GeneratedMealDaySchema>;
export type GeneratedMealPlan = z.infer<typeof GeneratedMealPlanSchema>;
