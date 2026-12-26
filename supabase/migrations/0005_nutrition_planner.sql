-- FILI — Module 7 AI Diet & Nutrition Planner Tables
-- Builds incrementally on migrations 0001–0004.
-- Reuses existing public.daily_targets (nutrition targets) and
-- public.user_nutrition_preferences (food preferences).
-- Security: Row Level Security (RLS) is enabled on every table.

-- 1. Meal Plans
create table if not exists public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2 and char_length(name) <= 120),
  scope text not null check (scope in ('daily', 'weekly')),
  diet_type text not null check (diet_type in ('vegetarian', 'non-vegetarian', 'vegan', 'eggetarian')),
  calorie_target integer not null check (calorie_target >= 1000 and calorie_target <= 6000),
  protein_target_g integer not null check (protein_target_g >= 30 and protein_target_g <= 400),
  carbs_target_g integer not null check (carbs_target_g >= 30 and carbs_target_g <= 900),
  fat_target_g integer not null check (fat_target_g >= 20 and fat_target_g <= 300),
  summary text not null,
  nutrition_guidance text not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  generated_by text not null default 'ai' check (generated_by in ('ai', 'manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists meal_plans_user_status_idx on public.meal_plans (user_id, status, created_at desc);

drop trigger if exists meal_plans_set_updated_at on public.meal_plans;
create trigger meal_plans_set_updated_at
  before update on public.meal_plans
  for each row execute function public.set_updated_at();

-- 2. Meal Plan Days (1 row for daily plans, up to 7 rows for weekly plans)
create table if not exists public.meal_plan_days (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.meal_plans (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  day_order smallint not null check (day_order >= 1 and day_order <= 7),
  day_label text not null check (day_label in ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')),
  title text not null,
  nutrition_note text not null default '',
  created_at timestamptz not null default now(),
  unique (plan_id, day_order)
);
create index if not exists meal_plan_days_plan_idx on public.meal_plan_days (plan_id, day_order);

-- 3. Meal Plan Items (fully editable by user)
create table if not exists public.meal_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_day_id uuid not null references public.meal_plan_days (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  meal_slot text not null check (meal_slot in ('breakfast', 'lunch', 'snack', 'dinner')),
  item_order smallint not null default 1 check (item_order >= 1 and item_order <= 30),
  food_id text,
  name text not null check (char_length(trim(name)) >= 1 and char_length(name) <= 140),
  serving_size text not null,
  calories integer not null check (calories >= 0 and calories <= 3000),
  protein_g numeric(6, 1) not null default 0 check (protein_g >= 0 and protein_g <= 250),
  carbs_g numeric(6, 1) not null default 0 check (carbs_g >= 0 and carbs_g <= 400),
  fat_g numeric(6, 1) not null default 0 check (fat_g >= 0 and fat_g <= 200),
  source text not null default 'User entry',
  selection_reason text not null default '',
  alternatives text[] not null default '{}',
  preparation_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists meal_plan_items_day_idx on public.meal_plan_items (plan_day_id, meal_slot, item_order);

drop trigger if exists meal_plan_items_set_updated_at on public.meal_plan_items;
create trigger meal_plan_items_set_updated_at
  before update on public.meal_plan_items
  for each row execute function public.set_updated_at();

-- 4. Meal Substitutions History
create table if not exists public.meal_substitutions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_item_id uuid references public.meal_plan_items (id) on delete set null,
  original_name text not null,
  substitute_name text not null,
  reason text not null default '',
  calories integer not null default 0 check (calories >= 0 and calories <= 3000),
  protein_g numeric(6, 1) not null default 0,
  carbs_g numeric(6, 1) not null default 0,
  fat_g numeric(6, 1) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists meal_substitutions_user_idx on public.meal_substitutions (user_id, created_at desc);

-- Enable Row Level Security
alter table public.meal_plans enable row level security;
alter table public.meal_plan_days enable row level security;
alter table public.meal_plan_items enable row level security;
alter table public.meal_substitutions enable row level security;

-- RLS policies
drop policy if exists "Users manage own meal plans" on public.meal_plans;
create policy "Users manage own meal plans"
  on public.meal_plans for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own meal plan days" on public.meal_plan_days;
create policy "Users manage own meal plan days"
  on public.meal_plan_days for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own meal plan items" on public.meal_plan_items;
create policy "Users manage own meal plan items"
  on public.meal_plan_items for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own meal substitutions" on public.meal_substitutions;
create policy "Users manage own meal substitutions"
  on public.meal_substitutions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
