-- FILI — Module 11 Couple and Family Mode
-- Builds incrementally on migrations 0001–0007.
--
-- PRIVACY & SECURITY MODEL:
-- 1. Every person keeps their own Supabase auth.users identity.
-- 2. ALL personal tables (profiles, daily_targets, meal_logs, water_logs, weight_logs,
--    workout_sessions, workout_plans*, meal_plans*, sleep_logs, coach_*) remain STRICTLY
--    locked to auth.uid() = user_id. Household membership NEVER grants access to private rows.
-- 3. Sharing is strictly opt-in per member via public.household_member_permissions
--    (private-by-default: goal/meal/workout/tracking flags all default to FALSE).
-- 4. Shared meal plans are explicit snapshots stored in household_shared_meal_plans and
--    require share_meal_plan = true in the sharer's permissions row (revoking hides them).
-- 5. Cross-member summaries are exposed ONLY through SECURITY DEFINER RPCs that verify
--    active co-membership AND each target member's explicit consent flags.

-- 1. Households
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2 and char_length(name) <= 80),
  description text check (description is null or char_length(description) <= 240),
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists households_owner_idx on public.households (owner_id);

drop trigger if exists households_set_updated_at on public.households;
create trigger households_set_updated_at
  before update on public.households
  for each row execute function public.set_updated_at();

-- 2. Household Members
create table if not exists public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  relationship_label text check (relationship_label is null or char_length(relationship_label) <= 40),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index if not exists household_members_user_idx on public.household_members (user_id);

-- 3. Per-Member Explicit Sharing Permissions (Private by default)
create table if not exists public.household_member_permissions (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  share_display_name boolean not null default true,
  share_fitness_goal boolean not null default false,
  share_meal_plan boolean not null default false,
  share_workout_summary boolean not null default false,
  share_tracking_summary boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (household_id, user_id),
  foreign key (household_id, user_id)
    references public.household_members (household_id, user_id)
    on delete cascade
);

drop trigger if exists household_member_permissions_set_updated_at on public.household_member_permissions;
create trigger household_member_permissions_set_updated_at
  before update on public.household_member_permissions
  for each row execute function public.set_updated_at();

-- 4. Household Invitations
create table if not exists public.household_invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  invited_email text not null check (char_length(trim(invited_email)) >= 5 and char_length(invited_email) <= 254),
  invited_by uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  relationship_label text check (relationship_label is null or char_length(relationship_label) <= 40),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'revoked')),
  expires_at timestamptz not null default (now() + interval '14 days'),
  responded_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists household_invitations_household_idx
  on public.household_invitations (household_id, status, created_at desc);
create index if not exists household_invitations_email_idx
  on public.household_invitations (lower(invited_email), status);
create unique index if not exists household_invitations_pending_unique_idx
  on public.household_invitations (household_id, lower(invited_email))
  where status = 'pending';

-- 5. Shared Meal Plans (Explicit Snapshots — Private meal_plans remain locked)
create table if not exists public.household_shared_meal_plans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  shared_by_user_id uuid not null references auth.users (id) on delete cascade,
  source_meal_plan_id uuid,
  title text not null check (char_length(trim(title)) >= 2 and char_length(title) <= 120),
  description text check (description is null or char_length(description) <= 400),
  servings smallint not null default 2 check (servings >= 1 and servings <= 20),
  meals_json jsonb not null default '[]'::jsonb check (jsonb_typeof(meals_json) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists household_shared_meal_plans_household_idx
  on public.household_shared_meal_plans (household_id, updated_at desc);

drop trigger if exists household_shared_meal_plans_set_updated_at on public.household_shared_meal_plans;
create trigger household_shared_meal_plans_set_updated_at
  before update on public.household_shared_meal_plans
  for each row execute function public.set_updated_at();

-- 6. Shared Grocery Lists
create table if not exists public.household_grocery_lists (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 2 and char_length(title) <= 100),
  notes text check (notes is null or char_length(notes) <= 300),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists household_grocery_lists_household_idx
  on public.household_grocery_lists (household_id, updated_at desc);

drop trigger if exists household_grocery_lists_set_updated_at on public.household_grocery_lists;
create trigger household_grocery_lists_set_updated_at
  before update on public.household_grocery_lists
  for each row execute function public.set_updated_at();

-- 7. Shared Grocery Items
create table if not exists public.household_grocery_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.household_grocery_lists (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 1 and char_length(name) <= 120),
  quantity text check (quantity is null or char_length(quantity) <= 40),
  category text not null default 'Other' check (category in ('Produce', 'Protein', 'Dairy', 'Grains', 'Pantry', 'Other')),
  checked boolean not null default false,
  added_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists household_grocery_items_list_idx
  on public.household_grocery_items (list_id, checked asc, created_at asc);

drop trigger if exists household_grocery_items_set_updated_at on public.household_grocery_items;
create trigger household_grocery_items_set_updated_at
  before update on public.household_grocery_items
  for each row execute function public.set_updated_at();

-- Helper functions (SECURITY DEFINER to avoid recursive RLS lookups)
create or replace function public.is_household_member(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = auth.uid()
  );
$$;

create or replace function public.is_household_admin(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = auth.uid()
      and hm.role in ('owner', 'admin')
  );
$$;

-- Create household atomically with caller as owner + private-by-default permissions
create or replace function public.create_household(
  p_name text,
  p_description text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_household_id uuid;
  v_clean_name text := trim(coalesce(p_name, ''));
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if char_length(v_clean_name) < 2 or char_length(v_clean_name) > 80 then
    raise exception 'Household name must be between 2 and 80 characters';
  end if;

  insert into public.households (name, description, owner_id)
  values (v_clean_name, nullif(trim(coalesce(p_description, '')), ''), v_user_id)
  returning id into v_household_id;

  insert into public.household_members (household_id, user_id, role, relationship_label)
  values (v_household_id, v_user_id, 'owner', 'Household owner');

  insert into public.household_member_permissions (
    household_id,
    user_id,
    share_display_name,
    share_fitness_goal,
    share_meal_plan,
    share_workout_summary,
    share_tracking_summary
  )
  values (v_household_id, v_user_id, true, false, false, false, false);

  return v_household_id;
end;
$$;

-- List pending invitations addressed to the authenticated user's verified email
create or replace function public.get_my_pending_invitations()
returns table (
  id uuid,
  household_id uuid,
  household_name text,
  household_description text,
  invited_email text,
  role text,
  relationship_label text,
  inviter_name text,
  expires_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    hi.id,
    hi.household_id,
    h.name as household_name,
    h.description as household_description,
    hi.invited_email,
    hi.role,
    hi.relationship_label,
    coalesce(nullif(trim(p.full_name), ''), 'Household member') as inviter_name,
    hi.expires_at,
    hi.created_at
  from public.household_invitations hi
  join public.households h on h.id = hi.household_id
  left join public.profiles p on p.id = hi.invited_by
  where auth.uid() is not null
    and hi.status = 'pending'
    and hi.expires_at > now()
    and nullif(auth.jwt() ->> 'email', '') is not null
    and lower(hi.invited_email) = lower(auth.jwt() ->> 'email')
  order by hi.created_at desc;
$$;

-- Accept or reject an invitation atomically
create or replace function public.respond_to_household_invitation(
  p_invitation_id uuid,
  p_action text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(nullif(auth.jwt() ->> 'email', ''));
  v_inv public.household_invitations%rowtype;
begin
  if v_user_id is null or v_email is null then
    raise exception 'Authentication with a verified email is required';
  end if;
  if p_action not in ('accept', 'reject') then
    raise exception 'Action must be accept or reject';
  end if;

  select * into v_inv
  from public.household_invitations
  where id = p_invitation_id
    and status = 'pending'
    and expires_at > now()
    and lower(invited_email) = v_email
  for update;

  if not found then
    raise exception 'Invitation not found, expired, or addressed to a different account';
  end if;

  if p_action = 'reject' then
    update public.household_invitations
    set status = 'rejected', responded_at = now()
    where id = v_inv.id;
    return v_inv.household_id;
  end if;

  update public.household_invitations
  set status = 'accepted', responded_at = now()
  where id = v_inv.id;

  insert into public.household_members (household_id, user_id, role, relationship_label)
  values (v_inv.household_id, v_user_id, v_inv.role, v_inv.relationship_label)
  on conflict (household_id, user_id) do nothing;

  insert into public.household_member_permissions (
    household_id,
    user_id,
    share_display_name,
    share_fitness_goal,
    share_meal_plan,
    share_workout_summary,
    share_tracking_summary
  )
  values (v_inv.household_id, v_user_id, true, false, false, false, false)
  on conflict (household_id, user_id) do nothing;

  return v_inv.household_id;
end;
$$;

-- Permission-aware member directory: NEVER leaks unshared personal data
create or replace function public.get_household_member_directory(p_household_id uuid)
returns table (
  user_id uuid,
  role text,
  relationship_label text,
  joined_at timestamptz,
  is_self boolean,
  display_name text,
  share_display_name boolean,
  share_fitness_goal boolean,
  share_meal_plan boolean,
  share_workout_summary boolean,
  share_tracking_summary boolean,
  shared_goal_focus text,
  shared_experience_level text,
  completed_workouts_7d integer,
  active_days_7d integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_household_member(p_household_id) then
    raise exception 'Access denied: not a member of this household';
  end if;

  return query
  select
    hm.user_id,
    hm.role,
    hm.relationship_label,
    hm.joined_at,
    (hm.user_id = auth.uid()) as is_self,
    case
      when hm.user_id = auth.uid() or coalesce(hmp.share_display_name, false)
        then coalesce(nullif(trim(p.full_name), ''), 'Household member')
      else 'Private member'
    end as display_name,
    coalesce(hmp.share_display_name, true) as share_display_name,
    coalesce(hmp.share_fitness_goal, false) as share_fitness_goal,
    coalesce(hmp.share_meal_plan, false) as share_meal_plan,
    coalesce(hmp.share_workout_summary, false) as share_workout_summary,
    coalesce(hmp.share_tracking_summary, false) as share_tracking_summary,
    case
      when hm.user_id = auth.uid() or coalesce(hmp.share_fitness_goal, false)
        then p.goal_focus
      else null
    end as shared_goal_focus,
    case
      when hm.user_id = auth.uid() or coalesce(hmp.share_fitness_goal, false)
        then p.experience_level
      else null
    end as shared_experience_level,
    case
      when hm.user_id = auth.uid() or coalesce(hmp.share_workout_summary, false)
        then (
          select count(*)::integer
          from public.workout_sessions ws
          where ws.user_id = hm.user_id
            and ws.status = 'completed'
            and ws.session_date >= (current_date - 6)
        )
      else null
    end as completed_workouts_7d,
    case
      when hm.user_id = auth.uid() or coalesce(hmp.share_tracking_summary, false)
        then (
          select count(distinct d)::integer
          from (
            select ml.logged_date as d
              from public.meal_logs ml
              where ml.user_id = hm.user_id and ml.logged_date >= (current_date - 6)
            union
            select wl.logged_date as d
              from public.water_logs wl
              where wl.user_id = hm.user_id and wl.logged_date >= (current_date - 6)
            union
            select wt.logged_date as d
              from public.weight_logs wt
              where wt.user_id = hm.user_id and wt.logged_date >= (current_date - 6)
            union
            select ws.session_date as d
              from public.workout_sessions ws
              where ws.user_id = hm.user_id
                and ws.status = 'completed'
                and ws.session_date >= (current_date - 6)
          ) active_dates
        )
      else null
    end as active_days_7d
  from public.household_members hm
  left join public.household_member_permissions hmp
    on hmp.household_id = hm.household_id and hmp.user_id = hm.user_id
  left join public.profiles p on p.id = hm.user_id
  where hm.household_id = p_household_id
  order by
    case hm.role when 'owner' then 0 when 'admin' then 1 else 2 end,
    hm.joined_at asc;
end;
$$;

-- Leave household or remove a non-owner member (admin/owner only)
create or replace function public.leave_or_remove_household_member(
  p_household_id uuid,
  p_target_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_id uuid := auth.uid();
  v_target_role text;
begin
  if v_caller_id is null then
    raise exception 'Authentication required';
  end if;

  select role into v_target_role
  from public.household_members
  where household_id = p_household_id and user_id = p_target_user_id;

  if not found then
    raise exception 'Member not found in this household';
  end if;

  if v_target_role = 'owner' then
    raise exception 'Household owner cannot leave without deleting the household';
  end if;

  if p_target_user_id <> v_caller_id and not public.is_household_admin(p_household_id) then
    raise exception 'Only household owners or admins can remove other members';
  end if;

  delete from public.household_shared_meal_plans
  where household_id = p_household_id and shared_by_user_id = p_target_user_id;

  delete from public.household_members
  where household_id = p_household_id and user_id = p_target_user_id;
end;
$$;

-- Restrict RPC execution strictly to authenticated users
revoke all on function public.is_household_member(uuid) from public, anon;
revoke all on function public.is_household_admin(uuid) from public, anon;
revoke all on function public.create_household(text, text) from public, anon;
revoke all on function public.get_my_pending_invitations() from public, anon;
revoke all on function public.respond_to_household_invitation(uuid, text) from public, anon;
revoke all on function public.get_household_member_directory(uuid) from public, anon;
revoke all on function public.leave_or_remove_household_member(uuid, uuid) from public, anon;

grant execute on function public.is_household_member(uuid) to authenticated;
grant execute on function public.is_household_admin(uuid) to authenticated;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.get_my_pending_invitations() to authenticated;
grant execute on function public.respond_to_household_invitation(uuid, text) to authenticated;
grant execute on function public.get_household_member_directory(uuid) to authenticated;
grant execute on function public.leave_or_remove_household_member(uuid, uuid) to authenticated;

-- Enable Row Level Security on ALL household tables
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_member_permissions enable row level security;
alter table public.household_invitations enable row level security;
alter table public.household_shared_meal_plans enable row level security;
alter table public.household_grocery_lists enable row level security;
alter table public.household_grocery_items enable row level security;

-- RLS: households
drop policy if exists "Members can view their households" on public.households;
create policy "Members can view their households"
  on public.households for select
  using (public.is_household_member(id) or owner_id = auth.uid());

drop policy if exists "Authenticated users can create households" on public.households;
create policy "Authenticated users can create households"
  on public.households for insert
  with check (owner_id = auth.uid());

drop policy if exists "Owners can update their household" on public.households;
create policy "Owners can update their household"
  on public.households for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "Owners can delete their household" on public.households;
create policy "Owners can delete their household"
  on public.households for delete
  using (owner_id = auth.uid());

-- RLS: household_members (membership mutations handled via RPCs / owner check)
drop policy if exists "Members can view household roster" on public.household_members;
create policy "Members can view household roster"
  on public.household_members for select
  using (public.is_household_member(household_id));

drop policy if exists "Owners can update member roles" on public.household_members;
create policy "Owners can update member roles"
  on public.household_members for update
  using (
    exists (
      select 1 from public.households h
      where h.id = household_id and h.owner_id = auth.uid()
    )
    and role <> 'owner'
  )
  with check (role in ('admin', 'member'));

-- RLS: household_member_permissions (strictly editable ONLY by owner of row)
drop policy if exists "Users can view own permissions" on public.household_member_permissions;
create policy "Users can view own permissions"
  on public.household_member_permissions for select
  using (user_id = auth.uid());

drop policy if exists "Users can insert own permissions" on public.household_member_permissions;
create policy "Users can insert own permissions"
  on public.household_member_permissions for insert
  with check (
    user_id = auth.uid()
    and public.is_household_member(household_id)
  );

drop policy if exists "Users can update own permissions" on public.household_member_permissions;
create policy "Users can update own permissions"
  on public.household_member_permissions for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- RLS: household_invitations
drop policy if exists "Admins or invitees can view invitations" on public.household_invitations;
create policy "Admins or invitees can view invitations"
  on public.household_invitations for select
  using (
    public.is_household_admin(household_id)
    or (
      nullif(auth.jwt() ->> 'email', '') is not null
      and lower(invited_email) = lower(auth.jwt() ->> 'email')
    )
  );

drop policy if exists "Admins can create invitations" on public.household_invitations;
create policy "Admins can create invitations"
  on public.household_invitations for insert
  with check (
    public.is_household_admin(household_id)
    and invited_by = auth.uid()
    and status = 'pending'
  );

drop policy if exists "Admins can revoke invitations" on public.household_invitations;
create policy "Admins can revoke invitations"
  on public.household_invitations for update
  using (public.is_household_admin(household_id))
  with check (status in ('pending', 'revoked'));

drop policy if exists "Admins can delete invitations" on public.household_invitations;
create policy "Admins can delete invitations"
  on public.household_invitations for delete
  using (public.is_household_admin(household_id));

-- RLS: household_shared_meal_plans (requires explicit share_meal_plan = true consent!)
drop policy if exists "Members can view consented shared meal plans" on public.household_shared_meal_plans;
create policy "Members can view consented shared meal plans"
  on public.household_shared_meal_plans for select
  using (
    public.is_household_member(household_id)
    and (
      shared_by_user_id = auth.uid()
      or exists (
        select 1
        from public.household_member_permissions hmp
        where hmp.household_id = household_shared_meal_plans.household_id
          and hmp.user_id = household_shared_meal_plans.shared_by_user_id
          and hmp.share_meal_plan = true
      )
    )
  );

drop policy if exists "Members with consent can share meal plans" on public.household_shared_meal_plans;
create policy "Members with consent can share meal plans"
  on public.household_shared_meal_plans for insert
  with check (
    shared_by_user_id = auth.uid()
    and public.is_household_member(household_id)
    and exists (
      select 1
      from public.household_member_permissions hmp
      where hmp.household_id = household_shared_meal_plans.household_id
        and hmp.user_id = auth.uid()
        and hmp.share_meal_plan = true
    )
  );

drop policy if exists "Sharer can update own shared meal plan" on public.household_shared_meal_plans;
create policy "Sharer can update own shared meal plan"
  on public.household_shared_meal_plans for update
  using (shared_by_user_id = auth.uid())
  with check (shared_by_user_id = auth.uid());

drop policy if exists "Sharer or admin can delete shared meal plan" on public.household_shared_meal_plans;
create policy "Sharer or admin can delete shared meal plan"
  on public.household_shared_meal_plans for delete
  using (
    shared_by_user_id = auth.uid()
    or public.is_household_admin(household_id)
  );

-- RLS: household_grocery_lists (explicit creator attribution on insert)
drop policy if exists "Members manage household grocery lists" on public.household_grocery_lists;
drop policy if exists "Members can view grocery lists" on public.household_grocery_lists;
drop policy if exists "Members can create grocery lists" on public.household_grocery_lists;
drop policy if exists "Members can update grocery lists" on public.household_grocery_lists;
drop policy if exists "Members can delete grocery lists" on public.household_grocery_lists;

create policy "Members can view grocery lists"
  on public.household_grocery_lists for select
  using (public.is_household_member(household_id));

create policy "Members can create grocery lists"
  on public.household_grocery_lists for insert
  with check (
    public.is_household_member(household_id)
    and created_by = auth.uid()
  );

create policy "Members can update grocery lists"
  on public.household_grocery_lists for update
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "Members can delete grocery lists"
  on public.household_grocery_lists for delete
  using (public.is_household_member(household_id));

-- RLS: household_grocery_items (verify parent list belongs to same household & added_by attribution)
drop policy if exists "Members manage household grocery items" on public.household_grocery_items;
drop policy if exists "Members can view grocery items" on public.household_grocery_items;
drop policy if exists "Members can insert grocery items" on public.household_grocery_items;
drop policy if exists "Members can update grocery items" on public.household_grocery_items;
drop policy if exists "Members can delete grocery items" on public.household_grocery_items;

create policy "Members can view grocery items"
  on public.household_grocery_items for select
  using (public.is_household_member(household_id));

create policy "Members can insert grocery items"
  on public.household_grocery_items for insert
  with check (
    public.is_household_member(household_id)
    and added_by = auth.uid()
    and exists (
      select 1
      from public.household_grocery_lists l
      where l.id = list_id and l.household_id = household_grocery_items.household_id
    )
  );

create policy "Members can update grocery items"
  on public.household_grocery_items for update
  using (public.is_household_member(household_id))
  with check (
    public.is_household_member(household_id)
    and exists (
      select 1
      from public.household_grocery_lists l
      where l.id = list_id and l.household_id = household_grocery_items.household_id
    )
  );

create policy "Members can delete grocery items"
  on public.household_grocery_items for delete
  using (public.is_household_member(household_id));
