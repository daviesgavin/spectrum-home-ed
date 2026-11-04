-- Spectrum Home Ed: student/child limits follow the PAID plan, enforced in the database.
-- Family plan or free: 3. Professional plan or free access (comp): 15. Admins: no limit.

create or replace function public.my_access() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'is_admin', public.is_admin(),
    'comp', exists (select 1 from public.comp_access c
                    where c.email = lower(coalesce(auth.jwt() ->> 'email', ''))
                      and (c.expires_on is null or c.expires_on >= current_date)),
    'subscribed', exists (select 1 from public.subscriptions s
                          where s.user_id = auth.uid() and s.status in ('active', 'trialing')),
    'plan', (select s.plan from public.subscriptions s
             where s.user_id = auth.uid() and s.status in ('active', 'trialing', 'past_due') limit 1),
    'ai_plans_used', (select count(*) from public.generations g where g.parent_id = auth.uid())
  );
$$;

create or replace function public.child_limit(uid uuid) returns int
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.admins a join auth.users u on lower(u.email) = a.email where u.id = uid) then 100000
    when exists (select 1 from public.subscriptions s where s.user_id = uid and s.plan = 'pro' and s.status in ('active','trialing','past_due')) then 15
    when exists (select 1 from public.comp_access c join auth.users u on lower(u.email) = c.email
                 where u.id = uid and (c.expires_on is null or c.expires_on >= current_date)) then 15
    else 3 end;
$$;
revoke all on function public.child_limit(uuid) from public, anon, authenticated;

create or replace function public.enforce_child_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; lim int;
begin
  perform pg_advisory_xact_lock(hashtext(new.parent_id::text));
  select count(*) into n from public.children where parent_id = new.parent_id;
  lim := public.child_limit(new.parent_id);
  if n >= lim then
    raise exception 'Your plan includes up to % profiles. Remove one to add another.', lim using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists children_limit on public.children;
create trigger children_limit before insert on public.children for each row execute function public.enforce_child_limit();
