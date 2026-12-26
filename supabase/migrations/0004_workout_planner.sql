-- FILI — Module 6 AI Workout Planner Tables
-- Builds incrementally on migrations 0001–0003.
-- Security: Row Level Security (RLS) is enabled on every table.
-- Users can strictly read and mutate only their own workout plans and logs.

-- 1. Workout Plans
create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2 and char_length(name) <= 120),
  goal_focus text not null,
  experience_level text not null check (experience_level in ('beginner', 'intermediate', 'advanced')),
  days_per_week smallint not null check (days_per_week >= 1 and days_per_week <= 7),
  workout_environment text not null check (workout_environment in ('gym', 'home', 'hybrid')),
  summary text not null,
  safety_note text not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  generated_by text not null default 'ai' check (generated_by in ('ai', 'manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists workout_plans_user_status_idx on public.workout_plans (user_id, status, created_at desc);

drop trigger if exists workout_plans_set_updated_at on public.workout_plans;
create trigger workout_plans_set_updated_at
  before update on public.workout_plans
  for each row execute function public.set_updated_at();

-- 2. Workout Plan Days (always 7 rows per plan including recovery days)
create table if not exists public.workout_plan_days (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.workout_plans (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  day_order smallint not null check (day_order >= 1 and day_order <= 7),
  day_label text not null check (day_label in ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')),
  title text not null,
  focus text not null,
  is_recovery_day boolean not null default false,
  estimated_duration_min smallint not null default 0 check (estimated_duration_min >= 0 and estimated_duration_min <= 180),
  warmup_guidance text not null,
  cooldown_guidance text not null,
  created_at timestamptz not null default now(),
  unique (plan_id, day_order)
);
create index if not exists workout_plan_days_plan_idx on public.workout_plan_days (plan_id, day_order);

-- 3. Workout Plan Exercises
create table if not exists public.workout_plan_exercises (
  id uuid primary key default gen_random_uuid(),
  plan_day_id uuid not null references public.workout_plan_days (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  exercise_order smallint not null check (exercise_order >= 1 and exercise_order <= 20),
  exercise_id text not null,
  exercise_name text not null,
  target_muscle text not null,
  secondary_muscles text[] not null default '{}',
  equipment text not null check (equipment in ('barbell', 'dumbbell', 'bodyweight', 'machine', 'cable', 'band', 'cardio')),
  difficulty text not null check (difficulty in ('beginner', 'intermediate', 'advanced')),
  sets smallint not null check (sets >= 1 and sets <= 10),
  reps text not null,
  rest_sec smallint not null default 60 check (rest_sec >= 0 and rest_sec <= 300),
  instructions text not null,
  selection_reason text not null,
  alternatives text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists workout_plan_exercises_day_idx on public.workout_plan_exercises (plan_day_id, exercise_order);

-- 4. Exercise Completion Records (per date so plans can be repeated week over week)
create table if not exists public.exercise_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_day_id uuid not null references public.workout_plan_days (id) on delete cascade,
  plan_exercise_id uuid not null references public.workout_plan_exercises (id) on delete cascade,
  completed_date date not null default current_date,
  completed_at timestamptz not null default now(),
  unique (user_id, plan_exercise_id, completed_date)
);
create index if not exists exercise_completions_user_date_idx on public.exercise_completions (user_id, completed_date desc);

-- Enable Row Level Security
alter table public.workout_plans enable row level security;
alter table public.workout_plan_days enable row level security;
alter table public.workout_plan_exercises enable row level security;
alter table public.exercise_completions enable row level security;

-- RLS policies
drop policy if exists "Users manage own workout plans" on public.workout_plans;
create policy "Users manage own workout plans"
  on public.workout_plans for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own workout plan days" on public.workout_plan_days;
create policy "Users manage own workout plan days"
  on public.workout_plan_days for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own workout plan exercises" on public.workout_plan_exercises;
create policy "Users manage own workout plan exercises"
  on public.workout_plan_exercises for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own exercise completions" on public.exercise_completions;
create policy "Users manage own exercise completions"
  on public.exercise_completions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
