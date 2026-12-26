-- FILI — Module 8 Daily Health & Nutrition Tracker
-- Builds incrementally on migrations 0001–0005.
-- Reuses existing public.daily_targets, public.meal_logs, public.water_logs,
-- public.weight_logs, public.workout_sessions, and public.exercise_completions.
-- Security: Row Level Security (RLS) is enabled on every table.

-- 1. Sleep Logs (one record per user per calendar date to prevent duplicates)
create table if not exists public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_date date not null default current_date,
  duration_hours numeric(4, 2) not null check (duration_hours >= 0.5 and duration_hours <= 18),
  quality smallint check (quality is null or (quality >= 1 and quality <= 5)),
  notes text check (notes is null or char_length(notes) <= 280),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, logged_date)
);
create index if not exists sleep_logs_user_date_idx on public.sleep_logs (user_id, logged_date desc);

drop trigger if exists sleep_logs_set_updated_at on public.sleep_logs;
create trigger sleep_logs_set_updated_at
  before update on public.sleep_logs
  for each row execute function public.set_updated_at();

alter table public.sleep_logs enable row level security;

drop policy if exists "Users manage own sleep logs" on public.sleep_logs;
create policy "Users manage own sleep logs"
  on public.sleep_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
