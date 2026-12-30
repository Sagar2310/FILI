-- Migration 0009: Align household 7-day active days and completed workouts
-- so future-dated logs are excluded and counts match the Overview dashboard.

create or replace function public.get_household_members_overview(
  p_household_id uuid
)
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
            and ws.session_date between (current_date - 6) and current_date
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
              where ml.user_id = hm.user_id
                and ml.logged_date between (current_date - 6) and current_date
            union
            select wl.logged_date as d
              from public.water_logs wl
              where wl.user_id = hm.user_id
                and wl.logged_date between (current_date - 6) and current_date
            union
            select sl.logged_date as d
              from public.sleep_logs sl
              where sl.user_id = hm.user_id
                and sl.logged_date between (current_date - 6) and current_date
            union
            select wt.logged_date as d
              from public.weight_logs wt
              where wt.user_id = hm.user_id
                and wt.logged_date between (current_date - 6) and current_date
            union
            select ws.session_date as d
              from public.workout_sessions ws
              where ws.user_id = hm.user_id
                and ws.status = 'completed'
                and ws.session_date between (current_date - 6) and current_date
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
