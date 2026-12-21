-- Applied to the live database on 21 Dec 2026.
-- Spectrum Home Ed: admin dashboard extras, now with each account's area and accounts by state.
-- Area comes from what people already give us: a support worker's listing, a family's support worker request,
-- the city and state on a payment, or the state on a child's profile (most precise first).
create or replace function public.account_area(uid uuid) returns json language sql stable security definer set search_path = public as $$
  select coalesce(
    (select json_build_object('area', w.suburb || ' ' || w.state, 'state', w.state, 'from', 'listing') from workers w where w.user_id = uid),
    (select json_build_object('area', q.suburb || ' ' || q.state, 'state', q.state, 'from', 'request') from carer_requests q where q.family_id = uid order by q.created_at desc limit 1),
    (select json_build_object('area', trim(concat_ws(' ', s.city, s.state)), 'state', s.state, 'from', 'payment') from subscriptions s where s.user_id = uid and coalesce(s.city, s.state) is not null limit 1),
    (select json_build_object('area', string_agg(distinct c.state, ', '), 'state', min(c.state), 'from', 'child') from children c where c.parent_id = uid and c.state is not null having count(*) > 0)
  ) $$;
revoke all on function public.account_area(uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_dashboard_extra()
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare result json; since timestamptz := now() - interval '30 days';
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  select json_build_object(
    'types', json_build_object(
      'family', (select count(*) from auth.users where coalesce(raw_user_meta_data->>'account_type','family') not in ('pro', 'worker')),
      'worker', (select count(*) from auth.users where raw_user_meta_data->>'account_type' = 'worker'),
      'pro',    (select count(*) from auth.users where raw_user_meta_data->>'account_type' = 'pro'),
      'pro_month', (select count(*) from auth.users where raw_user_meta_data->>'account_type' = 'pro' and created_at >= since)
    ),
    'roles', (select coalesce(json_agg(r), '[]') from (select coalesce(nullif(raw_user_meta_data->>'role',''),'Not given') as role, count(*) as n from auth.users where raw_user_meta_data->>'account_type' = 'pro' group by 1 order by 2 desc) r),
    'paying_split', json_build_object(
      'family', (select count(*) from subscriptions where status in ('active','trialing') and coalesce(plan,'') <> 'pro'),
      'pro',    (select count(*) from subscriptions where status in ('active','trialing') and plan = 'pro')
    ),
    'recent', (select coalesce(json_agg(r), '[]') from (
      select u.email, u.created_at,
        case when u.raw_user_meta_data->>'account_type' = 'pro' then 'pro' when u.raw_user_meta_data->>'account_type' = 'worker' then 'worker' else 'family' end as type,
        u.raw_user_meta_data->>'role' as role, public.account_area(u.id) as area,
        u.raw_user_meta_data->>'organisation' as org,
        (select count(*) from children c where c.parent_id = u.id) as children,
        (select count(*) from plans p where p.parent_id = u.id) as plans,
        case when exists (select 1 from subscriptions s where s.user_id = u.id and s.status in ('active','trialing')) then 'paying'
             when exists (select 1 from comp_access ca where ca.email = lower(u.email) and (ca.expires_on is null or ca.expires_on >= current_date)) then 'free list'
             else 'free' end as access,
        u.last_sign_in_at
      from auth.users u order by u.created_at desc limit 40) r),
    'by_state', (select coalesce(json_agg(r order by r.n desc), '[]') from (
      select coalesce(public.account_area(u.id)->>'state', 'Not known yet') as state, count(*) as n,
        count(*) filter (where coalesce(u.raw_user_meta_data->>'account_type', 'family') = 'family') as families,
        count(*) filter (where u.raw_user_meta_data->>'account_type' = 'pro') as pros,
        count(*) filter (where u.raw_user_meta_data->>'account_type' = 'worker') as workers
      from auth.users u group by 1) r),
    'comp_status', (select coalesce(json_agg(r), '[]') from (
      select ca.email, u.created_at as signed_up, case when u.id is null then null when u.raw_user_meta_data->>'account_type' = 'pro' then 'pro' else 'family' end as type, u.raw_user_meta_data->>'role' as role
      from comp_access ca left join auth.users u on lower(u.email) = ca.email) r),
    'tools', json_build_object(
      'session_plans', (select count(*) from plans where content->>'kind' = 'session' and created_at >= since),
      'weekly_plans',  (select count(*) from plans where coalesce(content->>'kind','') <> 'session' and created_at >= since),
      'home_sheets',   (select count(*) from plans where content ? 'home_sheet' and created_at >= since),
      'goals',         (select count(*) from goal_targets where created_at >= since),
      'goal_tries',    (select count(*) from goal_trials where created_at >= since),
      'words',         (select count(*) from comm_words where created_at >= since),
      'regulation',    (select count(*) from regulation_logs where created_at >= since),
      'schedules',     (select count(*) from visual_schedules where created_at >= since),
      'users_goals',   (select count(distinct parent_id) from goal_trials where created_at >= since),
      'users_words',   (select count(distinct parent_id) from comm_words where created_at >= since),
      'users_regulation', (select count(distinct parent_id) from regulation_logs where created_at >= since),
      'users_schedules',  (select count(distinct parent_id) from visual_schedules where created_at >= since)
    )
  ) into result;
  return result;
end $function$
