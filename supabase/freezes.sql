-- NOT YET APPLIED to the live database: waiting for Gavin's approval (Supabase approval prompt timed out on 21 Dec 2026).
-- Spectrum Home Ed: admin can freeze someone out of the support worker directory, and read a conversation only once it's reported.
-- A freeze is matched by account, email, Working with Children Check number and ABN, so a new account can't list again with the same check.
-- Frozen people can't list, post requests, start conversations or send messages. Their listing is hidden, requests closed and conversations closed.

create table if not exists public.account_freezes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text,
  wwc_number text,
  abn text,
  reason text check (char_length(reason) <= 500),
  created_by text,
  created_at timestamptz not null default now(),
  lifted_at timestamptz
);
alter table public.account_freezes enable row level security;
revoke all on public.account_freezes from anon, authenticated;
grant all on public.account_freezes to service_role;

create table if not exists public.admin_message_views (
  id bigint generated always as identity primary key,
  report_id uuid,
  thread_id uuid,
  admin_email text,
  viewed_at timestamptz not null default now()
);
alter table public.admin_message_views enable row level security;
revoke all on public.admin_message_views from anon, authenticated;
grant all on public.admin_message_views to service_role;

create or replace function public.norm_id(t text) returns text language sql immutable as $$
  select nullif(upper(regexp_replace(coalesce(t, ''), '[^A-Za-z0-9]', '', 'g')), '') $$;

create or replace function public.id_frozen(p_wwc text, p_abn text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from account_freezes f where f.lifted_at is null and (
    (public.norm_id(p_wwc) is not null and public.norm_id(f.wwc_number) = public.norm_id(p_wwc)) or
    (public.norm_id(p_abn) is not null and public.norm_id(f.abn) = public.norm_id(p_abn)))) $$;

create or replace function public.is_frozen(uid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select uid is not null and (
    exists (select 1 from account_freezes f where f.lifted_at is null and (f.user_id = uid or lower(f.email) = (select lower(u.email) from auth.users u where u.id = uid)))
    or exists (select 1 from workers w where w.user_id = uid and public.id_frozen(w.wwc_number, w.abn))) $$;
revoke all on function public.is_frozen(uuid), public.id_frozen(text, text) from public, anon;
grant execute on function public.is_frozen(uuid), public.id_frozen(text, text) to authenticated;

-- A frozen person's listing can never go live, whichever way it's saved (including the automatic check).
create or replace function public.workers_freeze_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('live', 'checking', 'review') and (public.is_frozen(new.user_id) or public.id_frozen(new.wwc_number, new.abn)) then
    new.status := 'hidden';
  end if;
  return new;
end $$;
drop trigger if exists workers_freeze_guard on public.workers;
create trigger workers_freeze_guard before insert or update on public.workers for each row execute function public.workers_freeze_guard();

create or replace function public.worker_submit() returns text language plpgsql security definer set search_path = public as $$
declare s text;
begin
  if public.is_frozen(auth.uid()) then raise exception 'Your account can''t use the support worker directory right now. Email hello@spectrumhomeed.com if you think this is a mistake.'; end if;
  update workers set status = 'checking', flags = '{}' where user_id = auth.uid() and status in ('draft','checking','live','review') returning status into s;
  return s;
end $$;

create or replace function public.check_request_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_frozen(new.family_id) then raise exception 'Your account can''t post requests right now. Email hello@spectrumhomeed.com if you think this is a mistake.'; end if;
  if (select count(*) from carer_requests where family_id = new.family_id and status = 'open' and expires_at > now()) >= 3 then
    raise exception 'You can have 3 open requests at a time. Close one first.';
  end if;
  return new;
end $$;

create or replace function public.messages_freeze_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_frozen(new.sender_id) then raise exception 'Your account can''t send messages right now. Email hello@spectrumhomeed.com if you think this is a mistake.'; end if;
  return new;
end $$;
drop trigger if exists messages_freeze_guard on public.carer_messages;
create trigger messages_freeze_guard before insert on public.carer_messages for each row execute function public.messages_freeze_guard();

create or replace function public.start_carer_thread(p_worker uuid, p_request uuid, p_body text, p_ack boolean, p_name text DEFAULT NULL::text)
 returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); fam uuid; wkr uuid; tid uuid;
begin
  if me is null then raise exception 'Please sign in.'; end if;
  if public.is_frozen(me) then raise exception 'Your account can''t send messages right now. Email hello@spectrumhomeed.com if you think this is a mistake.'; end if;
  if char_length(coalesce(trim(p_body), '')) < 1 or char_length(p_body) > 2000 then raise exception 'Write a message first (up to 2000 characters).'; end if;
  if p_request is not null then
    if not exists (select 1 from workers where user_id = me and status = 'live' and wwc_expiry >= current_date) then
      raise exception 'Your listing needs to be live before you can reply to families.';
    end if;
    select family_id into fam from carer_requests where id = p_request and status = 'open' and expires_at > now();
    if fam is null then raise exception 'That request has closed.'; end if;
    wkr := me;
  else
    if not coalesce(p_ack, false) then raise exception 'Please read and tick the family safety note first.'; end if;
    if not public.worker_is_live(p_worker::text) then raise exception 'That support worker is not available right now.'; end if;
    fam := me; wkr := p_worker;
  end if;
  if fam = wkr then raise exception 'You cannot message yourself.'; end if;
  if (select count(*) from carer_threads where created_by = me and created_at > now() - interval '1 day') >= 15 then
    raise exception 'You have started a lot of conversations today. Please try again tomorrow.';
  end if;
  select id into tid from carer_threads where family_id = fam and worker_id = wkr;
  if tid is null then
    insert into carer_threads (family_id, worker_id, request_id, created_by, family_ack_at, family_name)
    values (fam, wkr, p_request, me, case when me = fam then now() end, case when me = fam then nullif(left(trim(coalesce(p_name, '')), 40), '') end) returning id into tid;
  else
    if exists (select 1 from carer_threads where id = tid and blocked_by is not null) then raise exception 'This conversation is closed.'; end if;
    if me = fam then update carer_threads set family_ack_at = coalesce(family_ack_at, now()), family_name = coalesce(nullif(left(trim(coalesce(p_name, '')), 40), ''), family_name) where id = tid; end if;
  end if;
  insert into carer_messages (thread_id, sender_id, body) values (tid, me, trim(p_body));
  return tid;
end $$;

-- A frozen person can't reopen a conversation that was closed when they were frozen.
create or replace function public.block_carer_thread(tid uuid, on_off boolean) returns void language sql security definer set search_path = public as $$
  update carer_threads set blocked_by = case when on_off then auth.uid() else null end
  where id = tid and auth.uid() in (family_id, worker_id) and (blocked_by is null or blocked_by = auth.uid())
    and (on_off or not public.is_frozen(auth.uid())) $$;

-- Admins can read a conversation only if it has been reported.
drop policy if exists "messages members read" on public.carer_messages;
create policy "messages members read" on public.carer_messages for select to authenticated using (exists (
  select 1 from carer_threads t where t.id = carer_messages.thread_id and (auth.uid() in (t.family_id, t.worker_id)
    or (public.is_admin() and exists (select 1 from carer_reports r where r.thread_id = t.id))))));

create or replace function public.admin_report_messages(p_report uuid) returns json language plpgsql security definer set search_path = public as $$
declare tid uuid; fam uuid; wkr uuid;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  select r.thread_id into tid from carer_reports r where r.id = p_report;
  if tid is null then raise exception 'This report isn''t about a conversation.'; end if;
  select family_id, worker_id into fam, wkr from carer_threads where id = tid;
  insert into admin_message_views (report_id, thread_id, admin_email) values (p_report, tid, lower(auth.jwt() ->> 'email'));
  return (select coalesce(json_agg(json_build_object('from', case when m.sender_id = wkr then 'worker' else 'family' end, 'body', m.body, 'at', m.created_at) order by m.created_at), '[]')
    from carer_messages m where m.thread_id = tid);
end $$;
revoke all on function public.admin_report_messages(uuid) from public, anon;
grant execute on function public.admin_report_messages(uuid) to authenticated;

create or replace function public.admin_freeze(p_user uuid, p_email text, p_reason text) returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := p_user; em text; v_wwc text; v_abn text; fid uuid;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if uid is null and nullif(trim(coalesce(p_email, '')), '') is not null then select id into uid from auth.users where lower(email) = lower(trim(p_email)); end if;
  if uid is not null then select lower(email) into em from auth.users where id = uid; else em := nullif(lower(trim(coalesce(p_email, ''))), ''); end if;
  if em is null then raise exception 'Give an email address.'; end if;
  if exists (select 1 from admins a where a.email = em) then raise exception 'You can''t freeze an admin account.'; end if;
  if exists (select 1 from account_freezes f where f.lifted_at is null and (f.user_id = uid or f.email = em)) then raise exception 'That account is already frozen.'; end if;
  select wwc_number, abn into v_wwc, v_abn from workers where user_id = uid;
  insert into account_freezes (user_id, email, wwc_number, abn, reason, created_by)
    values (uid, em, v_wwc, v_abn, left(nullif(trim(coalesce(p_reason, '')), ''), 500), lower(auth.jwt() ->> 'email')) returning id into fid;
  if uid is not null then
    update workers set status = 'hidden' where user_id = uid;
    update carer_requests set status = 'closed' where family_id = uid and status <> 'closed';
    update carer_threads set blocked_by = uid where (family_id = uid or worker_id = uid) and blocked_by is null;
  end if;
  return fid;
end $$;
revoke all on function public.admin_freeze(uuid, text, text) from public, anon;
grant execute on function public.admin_freeze(uuid, text, text) to authenticated;

-- Lifting a freeze puts a hidden listing back in "Waiting for you", so you approve it before it goes live again.
create or replace function public.admin_unfreeze(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  update account_freezes set lifted_at = now() where id = p_id and lifted_at is null returning user_id into uid;
  if uid is not null and not public.is_frozen(uid) then update workers set status = 'review', flags = '{}' where user_id = uid and status = 'hidden'; end if;
end $$;
revoke all on function public.admin_unfreeze(uuid) from public, anon;
grant execute on function public.admin_unfreeze(uuid) to authenticated;

create or replace function public.admin_carers() returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return json_build_object(
    'workers', (select coalesce(json_agg(r order by r.status = 'review' desc, r.updated_at desc), '[]') from (
      select w.user_id, w.first_name, w.suburb, w.state, w.status, w.flags, w.wwc_state, w.wwc_number, w.wwc_given, w.wwc_family, w.wwc_expiry, w.wwc_doc,
        w.photo_path, w.abn, w.checked_at, w.updated_at, w.created_at, u.email,
        (w.status = 'live' and w.wwc_expiry >= current_date) as is_live, public.is_frozen(w.user_id) as frozen,
        (select count(*) from carer_threads t where t.worker_id = w.user_id) as threads
      from workers w join auth.users u on u.id = w.user_id where w.status <> 'draft' order by w.updated_at desc limit 300) r),
    'requests', (select coalesce(json_agg(r order by r.created_at desc), '[]') from (
      select q.id, q.family_id, q.suburb, q.postcode, q.state, q.days, q.times, q.overnight, q.kind, q.services, q.age_band, q.needs, q.note,
        q.status, q.created_at, q.expires_at, u.email as family_email,
        (select count(*) from carer_threads t where t.request_id = q.id) as replies
      from carer_requests q join auth.users u on u.id = q.family_id
      where q.status in ('open', 'review') and q.expires_at > now() order by q.created_at desc limit 200) r),
    'threads', (select coalesce(json_agg(r order by r.last_at desc), '[]') from (
      select t.id, t.worker_id, w.first_name as worker_name, wu.email as worker_email, fu.email as family_email, t.family_name,
        t.request_id, t.created_at, t.last_at, t.blocked_by is not null as closed,
        (select count(*) from carer_messages m where m.thread_id = t.id) as messages
      from carer_threads t left join workers w on w.user_id = t.worker_id
        join auth.users wu on wu.id = t.worker_id join auth.users fu on fu.id = t.family_id
      order by t.last_at desc limit 200) r),
    'reports', (select coalesce(json_agg(r order by r.created_at desc), '[]') from (
      select c.id, c.reason, c.details, c.status, c.created_at, c.worker_id, c.thread_id, c.request_id, ru.email as reporter_email, c.reporter_id,
        x.worker_uid, x.family_uid, (select first_name from workers where user_id = x.worker_uid) as worker_name,
        (select email from auth.users where id = x.worker_uid) as worker_email, (select email from auth.users where id = x.family_uid) as family_email,
        public.is_frozen(x.worker_uid) as worker_frozen, public.is_frozen(x.family_uid) as family_frozen
      from carer_reports c join auth.users ru on ru.id = c.reporter_id
        cross join lateral (select coalesce(c.worker_id, t.worker_id) as worker_uid, coalesce(t.family_id, q.family_id) as family_uid
          from (select 1) one left join carer_threads t on t.id = c.thread_id left join carer_requests q on q.id = c.request_id) x
      order by c.created_at desc limit 200) r),
    'freezes', (select coalesce(json_agg(r order by r.created_at desc), '[]') from (
      select f.id, f.user_id, f.email, f.wwc_number, f.abn, f.reason, f.created_by, f.created_at from account_freezes f where f.lifted_at is null order by f.created_at desc limit 200) r),
    'counts', json_build_object('live', (select count(*) from workers where status = 'live' and wwc_expiry >= current_date),
      'review', (select count(*) from workers where status = 'review'), 'requests', (select count(*) from carer_requests where status = 'open' and expires_at > now()),
      'threads', (select count(*) from carer_threads)));
end $$;
revoke all on function public.admin_carers() from public, anon;
grant execute on function public.admin_carers() to authenticated;
