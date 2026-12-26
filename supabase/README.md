# Supabase Setup (FILI — Module 3)

This directory holds the PostgreSQL schema migrations and local CLI configuration for FILI.

## 1. Connect Your Project

1. Create or open your project at [supabase.com](https://supabase.com).
2. Copy **Project URL** and **anon public key** from **Settings → API**.
3. Copy `.env.example` to `.env.local` and set:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Never expose `SUPABASE_SERVICE_ROLE_KEY` in client code or commit `.env.local`.

## 2. Apply the Schema & Row Level Security

Run all migrations in order in the **Supabase SQL Editor** or via the CLI:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_onboarding_fitness_profile.sql`
3. `supabase/migrations/0003_dashboard_tracking.sql`
4. `supabase/migrations/0004_workout_planner.sql`
5. `supabase/migrations/0005_nutrition_planner.sql`
6. `supabase/migrations/0006_sleep_tracker.sql`
7. `supabase/migrations/0007_ai_coach.sql`
8. `supabase/migrations/0008_household_mode.sql`

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

These create RLS-protected tables linked to `auth.users(id)`:
- `public.profiles`, `public.user_preferences`, `public.account_settings`
- `public.user_lifestyle`, `public.user_nutrition_preferences`, `public.user_safety_profiles`
- `public.daily_targets`, `public.meal_logs`, `public.water_logs`, `public.weight_logs`, `public.workout_sessions`
- `public.workout_plans`, `public.workout_plan_days`, `public.workout_plan_exercises`, `public.exercise_completions`
- `public.meal_plans`, `public.meal_plan_days`, `public.meal_plan_items`, `public.meal_substitutions`
- `public.sleep_logs`
- `public.coach_conversations`, `public.coach_messages`
- `public.households`, `public.household_members`, `public.household_member_permissions`, `public.household_invitations`, `public.household_shared_meal_plans`, `public.household_grocery_lists`, `public.household_grocery_items`

## 3. Configure Auth Redirect URLs

In **Authentication → URL Configuration**:
- Set **Site URL** to your app URL.
- Add your app origin to **Redirect URLs** so email verification, password reset (`/#/reset-password`), and Google OAuth return cleanly.

## 4. Enable Google Sign-In (Optional)

In **Authentication → Providers → Google**, toggle Google on and enter your Google OAuth Client ID and Secret. The app's **Continue with Google** button will activate automatically.

## 5. Verification Checklist

Once your keys are added and the migration is applied, verify:
- Registration sends a confirmation email and creates rows in `profiles`, `user_preferences`, and `account_settings`.
- Login succeeds with verified credentials and returns a clear error for an incorrect password.
- Logout clears the session and redirects to `/#/login`.
- Reloading preserves the active session.
- Unauthenticated access to `/#/dashboard` displays the sign-in gate.
- Querying another user's row ID is rejected by Row Level Security.
