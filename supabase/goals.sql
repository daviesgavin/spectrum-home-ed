-- Spectrum Home Ed: goal tracking (therapy and learning goals, one row per attempt)
-- Safe to run more than once.

create table if not exists public.goal_targets (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 300),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists goal_targets_child on public.goal_targets (child_id, created_at);

create table if not exists public.goal_trials (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id uuid not null references public.goal_targets(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  plan_id uuid references public.plans(id) on delete set null,
  rating text not null check (rating in ('N','H','P','I')),   -- not yet, full help, prompted, independent
  note text check (char_length(note) <= 300),
  logged_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists goal_trials_child on public.goal_trials (child_id, logged_on);
create index if not exists goal_trials_goal on public.goal_trials (goal_id, logged_on);

alter table public.goal_targets enable row level security;
alter table public.goal_trials enable row level security;
drop policy if exists "own goal targets" on public.goal_targets;
create policy "own goal targets" on public.goal_targets for all using (parent_id = auth.uid()) with check (parent_id = auth.uid());
drop policy if exists "own goal trials" on public.goal_trials;
create policy "own goal trials" on public.goal_trials for all using (parent_id = auth.uid()) with check (parent_id = auth.uid());
grant select, insert, update, delete on public.goal_targets, public.goal_trials to authenticated;
grant all on public.goal_targets, public.goal_trials to service_role;

-- A goal must belong to a child of the same account (at most 40 goals per child)
create or replace function public.check_goal_target() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.children c where c.id = new.child_id and c.parent_id = new.parent_id) then
    raise exception 'child does not belong to this account';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.goal_targets g where g.child_id = new.child_id) >= 40 then
    raise exception 'A child can have up to 40 goals. Delete old goals to add more.';
  end if;
  return new;
end $$;
drop trigger if exists goal_targets_check on public.goal_targets;
create trigger goal_targets_check before insert or update on public.goal_targets for each row execute function public.check_goal_target();

-- An attempt must be for a goal of the same account and child, and a plan (if any) of the same account
create or replace function public.check_goal_trial() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.goal_targets g where g.id = new.goal_id and g.parent_id = new.parent_id and g.child_id = new.child_id) then
    raise exception 'goal does not belong to this account';
  end if;
  if new.plan_id is not null and not exists (select 1 from public.plans p where p.id = new.plan_id and p.parent_id = new.parent_id) then
    raise exception 'plan does not belong to this account';
  end if;
  return new;
end $$;
drop trigger if exists goal_trials_check on public.goal_trials;
create trigger goal_trials_check before insert or update on public.goal_trials for each row execute function public.check_goal_trial();
