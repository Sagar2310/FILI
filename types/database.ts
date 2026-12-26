/**
 * Typed Supabase PostgreSQL Database schema matching
 * `supabase/migrations/0001_initial_schema.sql` and
 * `supabase/migrations/0002_onboarding_fitness_profile.sql`.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Gender = "female" | "male" | "non-binary" | "prefer-not-to-say";

export type GoalFocus =
  | "weight-loss"
  | "muscle-gain"
  | "body-recomposition"
  | "general-fitness"
  | "strength"
  | "endurance"
  | "mobility"
  | "nutrition"
  | "healthy-lifestyle"
  | "balance";

export type ExperienceLevel = "beginner" | "intermediate" | "advanced";
export type DailyActivityLevel =
  | "sedentary"
  | "lightly-active"
  | "moderately-active"
  | "very-active";
export type PreferredWorkoutTime =
  | "morning"
  | "midday"
  | "evening"
  | "flexible";
export type WorkoutEnvironment = "gym" | "home" | "hybrid";
export type DietType =
  | "vegetarian"
  | "non-vegetarian"
  | "vegan"
  | "eggetarian";
export type UnitSystem = "metric" | "imperial";
export type ThemePreference = "light" | "dark" | "system";
export type PrivacyLevel = "private" | "friends";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string | null;
          date_of_birth: string | null;
          age_years: number | null;
          gender: Gender | null;
          goal_focus: GoalFocus | null;
          fitness_goals: string[];
          experience_level: ExperienceLevel | null;
          height_cm: number | null;
          weight_kg: number | null;
          target_weight_kg: number | null;
          weekly_days: number;
          timezone: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          date_of_birth?: string | null;
          age_years?: number | null;
          gender?: Gender | null;
          goal_focus?: GoalFocus | null;
          fitness_goals?: string[];
          experience_level?: ExperienceLevel | null;
          height_cm?: number | null;
          weight_kg?: number | null;
          target_weight_kg?: number | null;
          weekly_days?: number;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          email?: string | null;
          full_name?: string | null;
          date_of_birth?: string | null;
          age_years?: number | null;
          gender?: Gender | null;
          goal_focus?: GoalFocus | null;
          fitness_goals?: string[];
          experience_level?: ExperienceLevel | null;
          height_cm?: number | null;
          weight_kg?: number | null;
          target_weight_kg?: number | null;
          weekly_days?: number;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_lifestyle: {
        Row: {
          user_id: string;
          occupation: string | null;
          working_hours_per_week: number | null;
          daily_activity_level: DailyActivityLevel | null;
          preferred_workout_time: PreferredWorkoutTime | null;
          available_workout_duration_min: number | null;
          available_workout_days: string[];
          workout_environment: WorkoutEnvironment | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          occupation?: string | null;
          working_hours_per_week?: number | null;
          daily_activity_level?: DailyActivityLevel | null;
          preferred_workout_time?: PreferredWorkoutTime | null;
          available_workout_duration_min?: number | null;
          available_workout_days?: string[];
          workout_environment?: WorkoutEnvironment | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          occupation?: string | null;
          working_hours_per_week?: number | null;
          daily_activity_level?: DailyActivityLevel | null;
          preferred_workout_time?: PreferredWorkoutTime | null;
          available_workout_duration_min?: number | null;
          available_workout_days?: string[];
          workout_environment?: WorkoutEnvironment | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_nutrition_preferences: {
        Row: {
          user_id: string;
          diet_type: DietType | null;
          food_allergies: string[];
          dietary_restrictions: string[];
          food_preferences: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          diet_type?: DietType | null;
          food_allergies?: string[];
          dietary_restrictions?: string[];
          food_preferences?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          diet_type?: DietType | null;
          food_allergies?: string[];
          dietary_restrictions?: string[];
          food_preferences?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_safety_profiles: {
        Row: {
          user_id: string;
          injuries: string | null;
          exercise_limitations: string | null;
          health_restrictions: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          injuries?: string | null;
          exercise_limitations?: string | null;
          health_restrictions?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          injuries?: string | null;
          exercise_limitations?: string | null;
          health_restrictions?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_preferences: {
        Row: {
          user_id: string;
          unit_system: UnitSystem;
          theme_preference: ThemePreference;
          weekly_digest_enabled: boolean;
          workout_reminders_enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          unit_system?: UnitSystem;
          theme_preference?: ThemePreference;
          weekly_digest_enabled?: boolean;
          workout_reminders_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          unit_system?: UnitSystem;
          theme_preference?: ThemePreference;
          weekly_digest_enabled?: boolean;
          workout_reminders_enabled?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      account_settings: {
        Row: {
          user_id: string;
          onboarding_completed: boolean;
          privacy_level: PrivacyLevel;
          data_export_requested_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          onboarding_completed?: boolean;
          privacy_level?: PrivacyLevel;
          data_export_requested_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          onboarding_completed?: boolean;
          privacy_level?: PrivacyLevel;
          data_export_requested_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      daily_targets: {
        Row: {
          user_id: string;
          calorie_target: number | null;
          protein_target_g: number | null;
          carbs_target_g: number | null;
          fat_target_g: number | null;
          water_target_ml: number | null;
          weekly_workout_target: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          calorie_target?: number | null;
          protein_target_g?: number | null;
          carbs_target_g?: number | null;
          fat_target_g?: number | null;
          water_target_ml?: number | null;
          weekly_workout_target?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          calorie_target?: number | null;
          protein_target_g?: number | null;
          carbs_target_g?: number | null;
          fat_target_g?: number | null;
          water_target_ml?: number | null;
          weekly_workout_target?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      meal_logs: {
        Row: {
          id: string;
          user_id: string;
          logged_date: string;
          meal_slot: "breakfast" | "lunch" | "dinner" | "snack";
          title: string;
          calories: number;
          protein_g: number;
          carbs_g: number;
          fat_g: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          logged_date?: string;
          meal_slot: "breakfast" | "lunch" | "dinner" | "snack";
          title: string;
          calories: number;
          protein_g?: number;
          carbs_g?: number;
          fat_g?: number;
          created_at?: string;
        };
        Update: {
          logged_date?: string;
          meal_slot?: "breakfast" | "lunch" | "dinner" | "snack";
          title?: string;
          calories?: number;
          protein_g?: number;
          carbs_g?: number;
          fat_g?: number;
        };
        Relationships: [];
      };
      water_logs: {
        Row: {
          id: string;
          user_id: string;
          logged_date: string;
          amount_ml: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          logged_date?: string;
          amount_ml: number;
          created_at?: string;
        };
        Update: {
          logged_date?: string;
          amount_ml?: number;
        };
        Relationships: [];
      };
      weight_logs: {
        Row: {
          id: string;
          user_id: string;
          logged_date: string;
          weight_kg: number;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          logged_date?: string;
          weight_kg: number;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          logged_date?: string;
          weight_kg?: number;
          notes?: string | null;
        };
        Relationships: [];
      };
      workout_sessions: {
        Row: {
          id: string;
          user_id: string;
          session_date: string;
          title: string;
          focus: string | null;
          duration_min: number | null;
          status: "scheduled" | "in_progress" | "completed" | "skipped";
          completed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          session_date?: string;
          title: string;
          focus?: string | null;
          duration_min?: number | null;
          status?: "scheduled" | "in_progress" | "completed" | "skipped";
          completed_at?: string | null;
          created_at?: string;
        };
        Update: {
          session_date?: string;
          title?: string;
          focus?: string | null;
          duration_min?: number | null;
          status?: "scheduled" | "in_progress" | "completed" | "skipped";
          completed_at?: string | null;
        };
        Relationships: [];
      };
      workout_plans: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          goal_focus: string;
          experience_level: "beginner" | "intermediate" | "advanced";
          days_per_week: number;
          workout_environment: "gym" | "home" | "hybrid";
          summary: string;
          safety_note: string;
          status: "active" | "archived";
          generated_by: "ai" | "manual";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          goal_focus: string;
          experience_level: "beginner" | "intermediate" | "advanced";
          days_per_week: number;
          workout_environment: "gym" | "home" | "hybrid";
          summary: string;
          safety_note: string;
          status?: "active" | "archived";
          generated_by?: "ai" | "manual";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          status?: "active" | "archived";
          summary?: string;
          safety_note?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      workout_plan_days: {
        Row: {
          id: string;
          plan_id: string;
          user_id: string;
          day_order: number;
          day_label: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
          title: string;
          focus: string;
          is_recovery_day: boolean;
          estimated_duration_min: number;
          warmup_guidance: string;
          cooldown_guidance: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          plan_id: string;
          user_id: string;
          day_order: number;
          day_label: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
          title: string;
          focus: string;
          is_recovery_day?: boolean;
          estimated_duration_min?: number;
          warmup_guidance: string;
          cooldown_guidance: string;
          created_at?: string;
        };
        Update: {
          title?: string;
          focus?: string;
          is_recovery_day?: boolean;
          estimated_duration_min?: number;
          warmup_guidance?: string;
          cooldown_guidance?: string;
        };
        Relationships: [];
      };
      workout_plan_exercises: {
        Row: {
          id: string;
          plan_day_id: string;
          user_id: string;
          exercise_order: number;
          exercise_id: string;
          exercise_name: string;
          target_muscle: string;
          secondary_muscles: string[];
          equipment: "barbell" | "dumbbell" | "bodyweight" | "machine" | "cable" | "band" | "cardio";
          difficulty: "beginner" | "intermediate" | "advanced";
          sets: number;
          reps: string;
          rest_sec: number;
          instructions: string;
          selection_reason: string;
          alternatives: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          plan_day_id: string;
          user_id: string;
          exercise_order: number;
          exercise_id: string;
          exercise_name: string;
          target_muscle: string;
          secondary_muscles?: string[];
          equipment: "barbell" | "dumbbell" | "bodyweight" | "machine" | "cable" | "band" | "cardio";
          difficulty: "beginner" | "intermediate" | "advanced";
          sets: number;
          reps: string;
          rest_sec?: number;
          instructions: string;
          selection_reason: string;
          alternatives?: string[];
          created_at?: string;
        };
        Update: {
          exercise_id?: string;
          exercise_name?: string;
          target_muscle?: string;
          secondary_muscles?: string[];
          equipment?: "barbell" | "dumbbell" | "bodyweight" | "machine" | "cable" | "band" | "cardio";
          difficulty?: "beginner" | "intermediate" | "advanced";
          sets?: number;
          reps?: string;
          rest_sec?: number;
          instructions?: string;
          selection_reason?: string;
          alternatives?: string[];
        };
        Relationships: [];
      };
      exercise_completions: {
        Row: {
          id: string;
          user_id: string;
          plan_day_id: string;
          plan_exercise_id: string;
          completed_date: string;
          completed_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          plan_day_id: string;
          plan_exercise_id: string;
          completed_date?: string;
          completed_at?: string;
        };
        Update: {
          completed_date?: string;
        };
        Relationships: [];
      };
      meal_plans: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          scope: "daily" | "weekly";
          diet_type: DietType;
          calorie_target: number;
          protein_target_g: number;
          carbs_target_g: number;
          fat_target_g: number;
          summary: string;
          nutrition_guidance: string;
          status: "active" | "archived";
          generated_by: "ai" | "manual";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          scope: "daily" | "weekly";
          diet_type: DietType;
          calorie_target: number;
          protein_target_g: number;
          carbs_target_g: number;
          fat_target_g: number;
          summary: string;
          nutrition_guidance: string;
          status?: "active" | "archived";
          generated_by?: "ai" | "manual";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          scope?: "daily" | "weekly";
          diet_type?: DietType;
          calorie_target?: number;
          protein_target_g?: number;
          carbs_target_g?: number;
          fat_target_g?: number;
          summary?: string;
          nutrition_guidance?: string;
          status?: "active" | "archived";
          updated_at?: string;
        };
        Relationships: [];
      };
      meal_plan_days: {
        Row: {
          id: string;
          plan_id: string;
          user_id: string;
          day_order: number;
          day_label: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
          title: string;
          nutrition_note: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          plan_id: string;
          user_id: string;
          day_order: number;
          day_label: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
          title: string;
          nutrition_note?: string;
          created_at?: string;
        };
        Update: {
          title?: string;
          nutrition_note?: string;
        };
        Relationships: [];
      };
      meal_plan_items: {
        Row: {
          id: string;
          plan_day_id: string;
          user_id: string;
          meal_slot: "breakfast" | "lunch" | "snack" | "dinner";
          item_order: number;
          food_id: string | null;
          name: string;
          serving_size: string;
          calories: number;
          protein_g: number;
          carbs_g: number;
          fat_g: number;
          source: string;
          selection_reason: string;
          alternatives: string[];
          preparation_note: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          plan_day_id: string;
          user_id: string;
          meal_slot: "breakfast" | "lunch" | "snack" | "dinner";
          item_order?: number;
          food_id?: string | null;
          name: string;
          serving_size: string;
          calories: number;
          protein_g?: number;
          carbs_g?: number;
          fat_g?: number;
          source?: string;
          selection_reason?: string;
          alternatives?: string[];
          preparation_note?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          meal_slot?: "breakfast" | "lunch" | "snack" | "dinner";
          item_order?: number;
          food_id?: string | null;
          name?: string;
          serving_size?: string;
          calories?: number;
          protein_g?: number;
          carbs_g?: number;
          fat_g?: number;
          source?: string;
          selection_reason?: string;
          alternatives?: string[];
          preparation_note?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      meal_substitutions: {
        Row: {
          id: string;
          user_id: string;
          plan_item_id: string | null;
          original_name: string;
          substitute_name: string;
          reason: string;
          calories: number;
          protein_g: number;
          carbs_g: number;
          fat_g: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          plan_item_id?: string | null;
          original_name: string;
          substitute_name: string;
          reason?: string;
          calories?: number;
          protein_g?: number;
          carbs_g?: number;
          fat_g?: number;
          created_at?: string;
        };
        Update: {
          reason?: string;
        };
        Relationships: [];
      };
      sleep_logs: {
        Row: {
          id: string;
          user_id: string;
          logged_date: string;
          duration_hours: number;
          quality: number | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          logged_date?: string;
          duration_hours: number;
          quality?: number | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          logged_date?: string;
          duration_hours?: number;
          quality?: number | null;
          notes?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      coach_conversations: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      coach_messages: {
        Row: {
          id: string;
          conversation_id: string;
          user_id: string;
          role: "user" | "assistant";
          content: string;
          category:
            | "general"
            | "nutrition"
            | "workout"
            | "progress"
            | "substitution"
            | "safety_referral"
            | null;
          safety_flag: boolean;
          professional_referral: string | null;
          actionable_tips: string[];
          used_context: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          user_id: string;
          role: "user" | "assistant";
          content: string;
          category?:
            | "general"
            | "nutrition"
            | "workout"
            | "progress"
            | "substitution"
            | "safety_referral"
            | null;
          safety_flag?: boolean;
          professional_referral?: string | null;
          actionable_tips?: string[];
          used_context?: string[];
          created_at?: string;
        };
        Update: {
          content?: string;
        };
        Relationships: [];
      };
      households: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          owner_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          owner_id: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          description?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      household_members: {
        Row: {
          household_id: string;
          user_id: string;
          role: "owner" | "admin" | "member";
          relationship_label: string | null;
          joined_at: string;
        };
        Insert: {
          household_id: string;
          user_id: string;
          role?: "owner" | "admin" | "member";
          relationship_label?: string | null;
          joined_at?: string;
        };
        Update: {
          role?: "owner" | "admin" | "member";
          relationship_label?: string | null;
        };
        Relationships: [];
      };
      household_member_permissions: {
        Row: {
          household_id: string;
          user_id: string;
          share_display_name: boolean;
          share_fitness_goal: boolean;
          share_meal_plan: boolean;
          share_workout_summary: boolean;
          share_tracking_summary: boolean;
          updated_at: string;
        };
        Insert: {
          household_id: string;
          user_id: string;
          share_display_name?: boolean;
          share_fitness_goal?: boolean;
          share_meal_plan?: boolean;
          share_workout_summary?: boolean;
          share_tracking_summary?: boolean;
          updated_at?: string;
        };
        Update: {
          share_display_name?: boolean;
          share_fitness_goal?: boolean;
          share_meal_plan?: boolean;
          share_workout_summary?: boolean;
          share_tracking_summary?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      household_invitations: {
        Row: {
          id: string;
          household_id: string;
          invited_email: string;
          invited_by: string;
          role: "admin" | "member";
          relationship_label: string | null;
          status: "pending" | "accepted" | "rejected" | "revoked";
          expires_at: string;
          responded_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          household_id: string;
          invited_email: string;
          invited_by: string;
          role?: "admin" | "member";
          relationship_label?: string | null;
          status?: "pending" | "accepted" | "rejected" | "revoked";
          expires_at?: string;
          responded_at?: string | null;
          created_at?: string;
        };
        Update: {
          status?: "pending" | "accepted" | "rejected" | "revoked";
          responded_at?: string | null;
        };
        Relationships: [];
      };
      household_shared_meal_plans: {
        Row: {
          id: string;
          household_id: string;
          shared_by_user_id: string;
          source_meal_plan_id: string | null;
          title: string;
          description: string | null;
          servings: number;
          meals_json: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          household_id: string;
          shared_by_user_id: string;
          source_meal_plan_id?: string | null;
          title: string;
          description?: string | null;
          servings?: number;
          meals_json?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          description?: string | null;
          servings?: number;
          meals_json?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      household_grocery_lists: {
        Row: {
          id: string;
          household_id: string;
          title: string;
          notes: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          household_id: string;
          title: string;
          notes?: string | null;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          notes?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      household_grocery_items: {
        Row: {
          id: string;
          list_id: string;
          household_id: string;
          name: string;
          quantity: string | null;
          category: "Produce" | "Protein" | "Dairy" | "Grains" | "Pantry" | "Other";
          checked: boolean;
          added_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          list_id: string;
          household_id: string;
          name: string;
          quantity?: string | null;
          category?: "Produce" | "Protein" | "Dairy" | "Grains" | "Pantry" | "Other";
          checked?: boolean;
          added_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          quantity?: string | null;
          category?: "Produce" | "Protein" | "Dairy" | "Grains" | "Pantry" | "Other";
          checked?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_household: {
        Args: { p_name: string; p_description?: string | null };
        Returns: string;
      };
      respond_to_household_invitation: {
        Args: { p_invitation_id: string; p_action: string };
        Returns: string;
      };
      leave_or_remove_household_member: {
        Args: { p_household_id: string; p_target_user_id: string };
        Returns: undefined;
      };
      get_my_pending_invitations: {
        Args: Record<string, never>;
        Returns: Array<{
          id: string;
          household_id: string;
          household_name: string;
          household_description: string | null;
          invited_email: string;
          role: string;
          relationship_label: string | null;
          inviter_name: string;
          expires_at: string;
          created_at: string;
        }>;
      };
      get_household_member_directory: {
        Args: { p_household_id: string };
        Returns: Array<{
          user_id: string;
          role: "owner" | "admin" | "member";
          relationship_label: string | null;
          joined_at: string;
          is_self: boolean;
          display_name: string;
          share_display_name: boolean;
          share_fitness_goal: boolean;
          share_meal_plan: boolean;
          share_workout_summary: boolean;
          share_tracking_summary: boolean;
          shared_goal_focus: string | null;
          shared_experience_level: string | null;
          completed_workouts_7d: number | null;
          active_days_7d: number | null;
        }>;
      };
      is_household_member: {
        Args: { p_household_id: string };
        Returns: boolean;
      };
      is_household_admin: {
        Args: { p_household_id: string };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
