-- FILI — Module 5 Dashboard Tracking Tables
-- Builds incrementally on 0001_initial_schema.sql and 0002_onboarding_fitness_profile.sql.
-- Security: Row Level Security (RLS) is enabled on every table.
-- Authenticated users can strictly read and mutate only their own records.

-- 1. Daily Targets (optional user-configured goals — never hardcoded as saved rows)
create table if not exists public.daily_targets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  calorie_target integer check (calorie_target is null or (calorie_target >= 800 and calorie_target <= 10000)),
  protein_target_g integer check (protein_target_g is null or (protein_target_g >= 20 and protein_target_g <= 500)),
  carbs_target_g integer check (carbs_target_g is null or (carbs_target_g >= 0 and carbs_target_g <= 1200)),
  fat_target_g integer check (fat_target_g is null or (fat_target_g >= 10 and fat_target_g <= 400)),
  water_target_ml integer check (water_target_ml is null or (water_target_ml >= 500 and water_target_ml <= 10000)),
  weekly_workout_target smallint check (weekly_workout_target is null or (weekly_workout_target >= 1 and weekly_workout_target <= 14)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists daily_targets_set_updated_at on public.daily_targets;
create trigger daily_targets_set_updated_at
  before update on public.daily_targets
  for each row execute function public.set_updated_at();

-- 2. Meal Logs
create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_date date not null default current_date,
  meal_slot text not null check (meal_slot in ('breakfast', 'lunch', 'dinner', 'snack')),
  title text not null check (char_length(trim(title)) >= 1 and char_length(title) <= 160),
  calories integer not null check (calories >= 0 and calories <= 6000),
  protein_g numeric(6, 1) not null default 0 check (protein_g >= 0 and protein_g <= 400),
  carbs_g numeric(6, 1) not null default 0 check (carbs_g >= 0 and carbs_g <= 800),
  fat_g numeric(6, 1) not null default 0 check (fat_g >= 0 and fat_g <= 300),
  created_at timestamptz not null default now()
);
create index if not exists meal_logs_user_date_idx on public.meal_logs (user_id, logged_date desc);

-- 3. Water Intake Logs
create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_date date not null default current_date,
  amount_ml integer not null check (amount_ml > 0 and amount_ml <= 4000),
  created_at timestamptz not null default now()
);
create index if not exists water_logs_user_date_idx on public.water_logs (user_id, logged_date desc);

-- 4. Weight Logs
create table if not exists public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_date date not null default current_date,
  weight_kg numeric(5, 1) not null check (weight_kg >= 20 and weight_kg <= 400),
  notes text check (notes is null or char_length(notes) <= 280),
  created_at timestamptz not null default now()
);
create index if not exists weight_logs_user_date_idx on public.weight_logs (user_id, logged_date desc, created_at desc);

-- 5. Workout Sessions
create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_date date not null default current_date,
  title text not null check (char_length(trim(title)) >= 1 and char_length(title) <= 160),
  focus text,
  duration_min smallint check (duration_min is null or (duration_min >= 5 and duration_min <= 300)),
  status text not null default 'scheduled' check (status in ('scheduled', 'in_progress', 'completed', 'skipped')),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists workout_sessions_user_date_idx on public.workout_sessions (user_id, session_date desc);

-- Enable Row Level Security on all tables
alter table public.daily_targets enable row level security;
alter table public.meal_logs enable row level security;
alter table public.water_logs enable row level security;
alter table public.weight_logs enable row level security;
alter table public.workout_sessions enable row level security;

-- RLS policies: daily_targets
drop policy if exists "Users manage own daily targets" on public.daily_targets;
create policy "Users manage own daily targets"
  on public.daily_targets for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS policies: meal_logs
drop policy if exists "Users manage own meal logs" on public.meal_logs;
create policy "Users manage own meal logs"
  on public.meal_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS policies: water_logs
drop policy if exists "Users manage own water logs" on public.water_logs;
create policy "Users manage own water logs"
  on public.water_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS policies: weight_logs
drop policy if exists "Users manage own weight logs" on public.weight_logs;
create policy "Users manage own weight logs"
  on public.weight_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS policies: workout_sessions
drop policy if exists "Users manage own workout sessions" on public.workout_sessions;
create policy "Users manage own workout sessions"
  on public.workout_sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
