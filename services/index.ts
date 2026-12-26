export { supabaseService } from "@/services/supabase.service";
export { authService, mapAuthError, type AuthActionResult } from "@/services/auth.service";
export {
  accountService,
  type AccountSettingsRow,
  type AccountSnapshot,
  type PreferencesRow,
  type ProfileRow,
} from "@/services/account.service";
export {
  dashboardService,
  type DailyTargetsRow,
  type DashboardData,
  type MealLogRow,
  type WaterLogRow,
  type WeightLogRow,
  type WorkoutSessionRow,
} from "@/services/dashboard.service";
export { requestAiCoaching, type AiServiceRequest } from "@/services/ai.service";
export {
  workoutService,
  type HydratedWorkoutDay,
  type HydratedWorkoutExercise,
  type HydratedWorkoutPlan,
  type WorkoutHistoryEntry,
  type WorkoutPlanDayRow,
  type WorkoutPlanExerciseRow,
  type WorkoutPlanRow,
} from "@/services/workout.service";
export {
  nutritionService,
  type HydratedMealDay,
  type HydratedMealPlan,
  type MealItemDraft,
  type MealPlanDayRow,
  type MealPlanItemRow,
  type MealPlanRow,
  type MealSubstitutionRow,
} from "@/services/nutrition.service";
export {
  trackerService,
  type ExerciseHistoryItem,
  type SleepLogRow,
  type TrackerRange,
  type TrackerSnapshot,
} from "@/services/tracker.service";
export {
  coachService,
  type CoachConversationRow,
  type CoachMessageRow,
  type ContextSummaryItem,
} from "@/services/coach.service";
export { analyticsService } from "@/services/analytics.service";
export {
  householdService,
  GROCERY_CATEGORIES,
  parseSharedMealsJson,
  type GroceryCategory,
  type GroceryItemRow,
  type GroceryListRow,
  type HouseholdInvitationRow,
  type HouseholdMemberCardData,
  type HouseholdPermissionsRow,
  type HouseholdRow,
  type HouseholdSnapshot,
  type HydratedGroceryList,
  type PendingInvitationItem,
  type SharedMealEntry,
  type SharedMealPlanRow,
} from "@/services/household.service";


