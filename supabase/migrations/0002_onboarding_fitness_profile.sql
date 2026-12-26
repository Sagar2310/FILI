-- FILI — Module 4 Onboarding & Personal Fitness Profile Migration
-- Builds incrementally on 0001_initial_schema.sql.
-- Security: Every table uses user_id/id as PRIMARY KEY (preventing duplicate
-- rows per user) and enforces Row Level Security scoped to auth.uid().

-- 1. Extend public.profiles with personal baseline & multi-goal selection
alter table public.profiles
  add column if not exists date_of_birth date,
  add column if not exists age_years smallint check (age_years is null or (age_years >= 13 and age_years <= 120)),
  add column if not exists gender text check (
    gender is null or gender in ('female', 'male', 'non-binary', 'prefer-not-to-say')
  ),
  add column if not exists fitness_goals text[] not null default '{}';

-- Expand goal_focus check constraint cleanly for all Module 4 goals
alter table public.profiles drop constraint if exists profiles_goal_focus_check;
alter table public.profiles add constraint profiles_goal_focus_check check (
  goal_focus is null or goal_focus in (
    'weight-loss',
    'muscle-gain',
    'body-recomposition',
    'general-fitness',
    'strength',
    'endurance',
    'mobility',
    'nutrition',
    'healthy-lifestyle',
    'balance'
  )
);

-- 2. Lifestyle & Schedule Profile
create table if not exists public.user_lifestyle (
  user_id uuid primary key references auth.users (id) on delete cascade,
  occupation text,
  working_hours_per_week numeric(4, 1) check (
    working_hours_per_week is null or (working_hours_per_week >= 0 and working_hours_per_week <= 120)
  ),
  daily_activity_level text check (
    daily_activity_level is null or daily_activity_level in (
      'sedentary',
      'lightly-active',
      'moderately-active',
      'very-active'
    )
  ),
  preferred_workout_time text check (
    preferred_workout_time is null or preferred_workout_time in (
      'morning',
      'midday',
      'evening',
      'flexible'
    )
  ),
  available_workout_duration_min smallint check (
    available_workout_duration_min is null or (
      available_workout_duration_min >= 10 and available_workout_duration_min <= 240
    )
  ),
  available_workout_days text[] not null default '{}',
  workout_environment text check (
    workout_environment is null or workout_environment in ('gym', 'home', 'hybrid')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Nutrition Preferences
create table if not exists public.user_nutrition_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  diet_type text check (
    diet_type is null or diet_type in (
      'vegetarian',
      'non-vegetarian',
      'vegan',
      'eggetarian'
    )
  ),
  food_allergies text[] not null default '{}',
  dietary_restrictions text[] not null default '{}',
  food_preferences text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Safety & Health Considerations
create table if not exists public.user_safety_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  injuries text,
  exercise_limitations text,
  health_restrictions text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Automatic updated_at triggers
drop trigger if exists user_lifestyle_set_updated_at on public.user_lifestyle;
create trigger user_lifestyle_set_updated_at
  before update on public.user_lifestyle
  for each row execute function public.set_updated_at();

drop trigger if exists user_nutrition_preferences_set_updated_at on public.user_nutrition_preferences;
create trigger user_nutrition_preferences_set_updated_at
  before update on public.user_nutrition_preferences
  for each row execute function public.set_updated_at();

drop trigger if exists user_safety_profiles_set_updated_at on public.user_safety_profiles;
create trigger user_safety_profiles_set_updated_at
  before update on public.user_safety_profiles
  for each row execute function public.set_updated_at();

-- Enable Row Level Security
alter table public.user_lifestyle enable row level security;
alter table public.user_nutrition_preferences enable row level security;
alter table public.user_safety_profiles enable row level security;

-- RLS policies: user_lifestyle
drop policy if exists "Users can view their own lifestyle" on public.user_lifestyle;
create policy "Users can view their own lifestyle"
  on public.user_lifestyle for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own lifestyle" on public.user_lifestyle;
create policy "Users can insert their own lifestyle"
  on public.user_lifestyle for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own lifestyle" on public.user_lifestyle;
create policy "Users can update their own lifestyle"
  on public.user_lifestyle for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS policies: user_nutrition_preferences
drop policy if exists "Users can view their own nutrition preferences" on public.user_nutrition_preferences;
create policy "Users can view their own nutrition preferences"
  on public.user_nutrition_preferences for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own nutrition preferences" on public.user_nutrition_preferences;
create policy "Users can insert their own nutrition preferences"
  on public.user_nutrition_preferences for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own nutrition preferences" on public.user_nutrition_preferences;
create policy "Users can update their own nutrition preferences"
  on public.user_nutrition_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS policies: user_safety_profiles
drop policy if exists "Users can view their own safety profile" on public.user_safety_profiles;
create policy "Users can view their own safety profile"
  on public.user_safety_profiles for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own safety profile" on public.user_safety_profiles;
create policy "Users can insert their own safety profile"
  on public.user_safety_profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own safety profile" on public.user_safety_profiles;
create policy "Users can update their own safety profile"
  on public.user_safety_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Keep signup trigger provisioning idempotent across all 1-to-1 user tables
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.account_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.user_lifestyle (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.user_nutrition_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.user_safety_profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;
