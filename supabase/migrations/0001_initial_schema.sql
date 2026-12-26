-- FILI — Module 3 Initial Schema, Profiles, Preferences & Account Settings
-- Run via Supabase SQL Editor or CLI: `supabase db push`
-- Security: Row Level Security (RLS) is enabled on every table.
-- Users can strictly read and mutate only their own rows linked to auth.users(id).

-- Shared updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  goal_focus text check (
    goal_focus is null or goal_focus in (
      'strength',
      'endurance',
      'mobility',
      'nutrition',
      'body-recomposition',
      'balance'
    )
  ),
  experience_level text check (
    experience_level is null or experience_level in ('beginner', 'intermediate', 'advanced')
  ),
  height_cm numeric(5, 1) check (height_cm is null or (height_cm >= 50 and height_cm <= 260)),
  weight_kg numeric(5, 1) check (weight_kg is null or (weight_kg >= 20 and weight_kg <= 400)),
  target_weight_kg numeric(5, 1) check (target_weight_kg is null or (target_weight_kg >= 20 and target_weight_kg <= 400)),
  weekly_days smallint not null default 4 check (weekly_days >= 1 and weekly_days <= 7),
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. User Preferences
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  unit_system text not null default 'metric' check (unit_system in ('metric', 'imperial')),
  theme_preference text not null default 'system' check (theme_preference in ('light', 'dark', 'system')),
  weekly_digest_enabled boolean not null default true,
  workout_reminders_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Account Settings
create table if not exists public.account_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  onboarding_completed boolean not null default false,
  privacy_level text not null default 'private' check (privacy_level in ('private', 'friends')),
  data_export_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep updated_at current automatically
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists user_preferences_set_updated_at on public.user_preferences;
create trigger user_preferences_set_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

drop trigger if exists account_settings_set_updated_at on public.account_settings;
create trigger account_settings_set_updated_at
  before update on public.account_settings
  for each row execute function public.set_updated_at();

-- Enable Row Level Security (mandatory)
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.account_settings enable row level security;

-- Profiles RLS policies
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- User preferences RLS policies
drop policy if exists "Users can view their own preferences" on public.user_preferences;
create policy "Users can view their own preferences"
  on public.user_preferences for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own preferences" on public.user_preferences;
create policy "Users can insert their own preferences"
  on public.user_preferences for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own preferences" on public.user_preferences;
create policy "Users can update their own preferences"
  on public.user_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Account settings RLS policies
drop policy if exists "Users can view their own account settings" on public.account_settings;
create policy "Users can view their own account settings"
  on public.account_settings for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own account settings" on public.account_settings;
create policy "Users can insert their own account settings"
  on public.account_settings for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own account settings" on public.account_settings;
create policy "Users can update their own account settings"
  on public.account_settings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Provision default rows atomically when a new Supabase user registers
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.account_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
