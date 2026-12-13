-- Spectrum Home Ed: share a child with a partner, carer, teacher or therapist
-- The child's owner invites someone by email. Once they accept, they can see the child's records and add their own
-- (plans, lesson records, goals, notes, photos). Only the owner can delete the child or manage sharing.
-- Safe to run more than once.

create table if not exists public.child_members (
  child_id uuid not null references public.children(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('carer','professional')),
  shared_by text,
  added_at timestamptz not null default now(),
  primary key (child_id, user_id)
);
create index if not exists child_members_user on public.child_members (user_id);

create table if not exists public.child_invites (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role text not null check (role in ('carer','professional')),
  child_name text not null,
  invited_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  inviter_email text,
  created_at timestamptz not null default now(),
  unique (child_id, email)
);

-- Access helpers (security definer, so policies don't recurse)
create or replace function public.owns_child(cid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from children c where c.id = cid and c.parent_id = auth.uid());
$$;
create or replace function public.can_view_child(cid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from children c where c.id = cid and c.parent_id = auth.uid())
      or exists (select 1 from child_members m where m.child_id = cid and m.user_id = auth.uid());
$$;
-- Same check for any user id (used by triggers, which run for the edge function too)
create or replace function public.user_can_view_child(cid uuid, uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from children c where c.id = cid and c.parent_id = uid)
      or exists (select 1 from child_members m where m.child_id = cid and m.user_id = uid);
$$;
create or replace function public.can_view_plan(pid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from plans p where p.id = pid and public.can_view_child(p.child_id));
$$;
-- Storage paths are <uploader id>/<child id>/<file>
create or replace function public.can_view_child_folder(folder text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from children c where c.id::text = folder and (c.parent_id = auth.uid() or exists (select 1 from child_members m where m.child_id = c.id and m.user_id = auth.uid())));
$$;
create or replace function public.owns_child_folder(folder text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from children c where c.id::text = folder and c.parent_id = auth.uid());
$$;
grant execute on function public.owns_child(uuid), public.can_view_child(uuid), public.can_view_plan(uuid), public.can_view_child_folder(text), public.owns_child_folder(text) to authenticated;
revoke all on function public.user_can_view_child(uuid, uuid) from public, anon, authenticated;

alter table public.child_members enable row level security;
alter table public.child_invites enable row level security;
drop policy if exists "members see" on public.child_members;
create policy "members see" on public.child_members for select using (user_id = auth.uid() or public.owns_child(child_id));
drop policy if exists "members leave or owner removes" on public.child_members;
create policy "members leave or owner removes" on public.child_members for delete using (user_id = auth.uid() or public.owns_child(child_id));
drop policy if exists "owner manages invites" on public.child_invites;
create policy "owner manages invites" on public.child_invites for all using (public.owns_child(child_id)) with check (public.owns_child(child_id) and invited_by = auth.uid());
drop policy if exists "invitee sees invite" on public.child_invites;
create policy "invitee sees invite" on public.child_invites for select using (email = lower(coalesce(auth.jwt()->>'email','')));
drop policy if exists "invitee declines" on public.child_invites;
create policy "invitee declines" on public.child_invites for delete using (email = lower(coalesce(auth.jwt()->>'email','')));
grant select, delete on public.child_members to authenticated;
grant select, insert, update, delete on public.child_invites to authenticated;
grant all on public.child_members, public.child_invites to service_role;

-- At most 10 invites and 10 members per child
create or replace function public.check_invite() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from child_invites where child_id = new.child_id) >= 10 or (select count(*) from child_members where child_id = new.child_id) >= 10 then
    raise exception 'A child can be shared with up to 10 people.';
  end if;
  if exists (select 1 from auth.users u join children c on c.parent_id = u.id where c.id = new.child_id and lower(u.email) = new.email) then
    raise exception 'That''s your own email address.';
  end if;
  if exists (select 1 from child_members m join auth.users u on u.id = m.user_id where m.child_id = new.child_id and lower(u.email) = new.email) then
    raise exception 'That person already has access.';
  end if;
  new.inviter_email := lower(coalesce(auth.jwt()->>'email', new.inviter_email));
  return new;
end $$;
drop trigger if exists child_invites_check on public.child_invites;
create trigger child_invites_check before insert on public.child_invites for each row execute function public.check_invite();

create or replace function public.accept_invite(invite uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare i child_invites;
begin
  select * into i from child_invites where id = invite and email = lower(coalesce(auth.jwt()->>'email',''));
  if i.id is null then raise exception 'This invitation is no longer available.'; end if;
  insert into child_members (child_id, user_id, role, shared_by) values (i.child_id, auth.uid(), i.role, i.inviter_email)
    on conflict (child_id, user_id) do update set role = excluded.role;
  delete from child_invites where id = invite;
  return i.child_id;
end $$;
revoke all on function public.accept_invite(uuid) from public, anon;
grant execute on function public.accept_invite(uuid) to authenticated;

-- Children: members can see; the owner and carers can edit the profile; only the owner can delete or add
drop policy if exists "own rows select" on public.children;
create policy "own rows select" on public.children for select using (parent_id = auth.uid() or exists (select 1 from child_members m where m.child_id = children.id and m.user_id = auth.uid()));
drop policy if exists "own rows update" on public.children;
create policy "own rows update" on public.children for update
  using (parent_id = auth.uid() or exists (select 1 from child_members m where m.child_id = children.id and m.user_id = auth.uid() and m.role = 'carer'))
  with check (parent_id = auth.uid() or exists (select 1 from child_members m where m.child_id = children.id and m.user_id = auth.uid() and m.role = 'carer'));

-- Child-linked tables: see the child's rows; add your own; edit any row on a child you can see; delete your own (the owner can delete any)
do $$
declare t text;
begin
  foreach t in array array['plans','evidence','programs','year_plans','reports','worksheets','goal_targets','goal_trials','comm_words','regulation_logs','visual_schedules','child_insights','social_stories'] loop
    execute format('drop policy if exists "own rows select" on public.%I', t);
    execute format('drop policy if exists "own rows insert" on public.%I', t);
    execute format('drop policy if exists "own rows update" on public.%I', t);
    execute format('drop policy if exists "own rows delete" on public.%I', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('drop policy if exists "own evidence" on public.%I', t);
    execute format('drop policy if exists "own programs" on public.%I', t);
    execute format('drop policy if exists "own year plans" on public.%I', t);
    execute format('drop policy if exists "own reports" on public.%I', t);
    execute format('drop policy if exists "own worksheets" on public.%I', t);
    execute format('drop policy if exists "own goal targets" on public.%I', t);
    execute format('drop policy if exists "own goal trials" on public.%I', t);
    execute format('drop policy if exists "shared select" on public.%I', t);
    execute format('drop policy if exists "shared insert" on public.%I', t);
    execute format('drop policy if exists "shared update" on public.%I', t);
    execute format('drop policy if exists "shared delete" on public.%I', t);
    execute format('create policy "shared select" on public.%I for select using (parent_id = auth.uid() or public.can_view_child(child_id))', t);
    execute format('create policy "shared insert" on public.%I for insert with check (parent_id = auth.uid() and public.can_view_child(child_id))', t);
    execute format('create policy "shared update" on public.%I for update using (public.can_view_child(child_id)) with check (public.can_view_child(child_id))', t);
    execute format('create policy "shared delete" on public.%I for delete using (parent_id = auth.uid() or public.owns_child(child_id))', t);
  end loop;
end $$;

-- Lesson records hang off a plan
drop policy if exists "own rows select" on public.lesson_logs;
drop policy if exists "own rows insert" on public.lesson_logs;
drop policy if exists "own rows update" on public.lesson_logs;
drop policy if exists "own rows delete" on public.lesson_logs;
create policy "own rows select" on public.lesson_logs for select using (parent_id = auth.uid() or public.can_view_plan(plan_id));
create policy "own rows insert" on public.lesson_logs for insert with check (parent_id = auth.uid() and public.can_view_plan(plan_id));
create policy "own rows update" on public.lesson_logs for update using (public.can_view_plan(plan_id)) with check (public.can_view_plan(plan_id));
create policy "own rows delete" on public.lesson_logs for delete using (parent_id = auth.uid() or public.can_view_plan(plan_id));

-- Triggers: the row's author must be able to see the child
create or replace function public.check_plan_child() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.user_can_view_child(new.child_id, new.parent_id) then raise exception 'child does not belong to this account'; end if;
  return new;
end $$;
create or replace function public.check_tool_child() returns trigger language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.user_can_view_child(new.child_id, new.parent_id) then raise exception 'child does not belong to this account'; end if;
  if tg_op = 'INSERT' then
    execute format('select count(*) from public.%I where child_id = $1', tg_table_name) into n using new.child_id;
    if n >= (case tg_table_name when 'visual_schedules' then 100 else 5000 end) then
      raise exception 'This list is full. Delete some old entries to add more.';
    end if;
  end if;
  return new;
end $$;
create or replace function public.check_goal_target() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.user_can_view_child(new.child_id, new.parent_id) then raise exception 'child does not belong to this account'; end if;
  if tg_op = 'INSERT' and (select count(*) from public.goal_targets g where g.child_id = new.child_id) >= 40 then
    raise exception 'A child can have up to 40 goals. Delete old goals to add more.';
  end if;
  return new;
end $$;
create or replace function public.check_goal_trial() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.goal_targets g where g.id = new.goal_id and g.child_id = new.child_id) or not public.user_can_view_child(new.child_id, new.parent_id) then
    raise exception 'goal does not belong to this account';
  end if;
  if new.plan_id is not null and not exists (select 1 from public.plans p where p.id = new.plan_id and p.child_id = new.child_id) then
    raise exception 'plan does not belong to this child';
  end if;
  return new;
end $$;

-- Photos and videos: anyone who can see the child can view them; each person uploads into their own folder; the owner can delete any
drop policy if exists "evidence own read" on storage.objects;
drop policy if exists "evidence own insert" on storage.objects;
drop policy if exists "evidence own delete" on storage.objects;
create policy "evidence own read" on storage.objects for select to authenticated
  using (bucket_id = 'evidence' and ((storage.foldername(name))[1] = auth.uid()::text or public.can_view_child_folder((storage.foldername(name))[2])));
create policy "evidence own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'evidence' and (storage.foldername(name))[1] = auth.uid()::text and public.can_view_child_folder((storage.foldername(name))[2]));
create policy "evidence own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'evidence' and ((storage.foldername(name))[1] = auth.uid()::text or public.owns_child_folder((storage.foldername(name))[2])));

-- For the owner: who a child is shared with, with email addresses
create or replace function public.child_sharing(cid uuid) returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.owns_child(cid) then raise exception 'Only the person who added this child can manage sharing.'; end if;
  return json_build_object(
    'members', (select coalesce(json_agg(json_build_object('user_id', m.user_id, 'email', u.email, 'role', m.role, 'added_at', m.added_at) order by m.added_at), '[]') from child_members m join auth.users u on u.id = m.user_id where m.child_id = cid),
    'invites', (select coalesce(json_agg(json_build_object('id', i.id, 'email', i.email, 'role', i.role, 'created_at', i.created_at) order by i.created_at), '[]') from child_invites i where i.child_id = cid));
end $$;
revoke all on function public.child_sharing(uuid) from public, anon;
grant execute on function public.child_sharing(uuid) to authenticated;
