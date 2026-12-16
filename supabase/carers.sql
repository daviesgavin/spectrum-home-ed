-- Spectrum Home Ed: support worker directory.
-- Support workers list themselves; families search by suburb and message them in the app.
-- Spectrum Home Ed introduces people only. Families make the final checks (WWC, references, interview).
-- Check details are reviewed automatically by the "carers" edge function, which sets status live or review.

-- ---------- support worker listings ----------
create table if not exists public.workers (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 40),
  photo_path text check (photo_path is null or char_length(photo_path) <= 120),
  suburb text not null check (char_length(suburb) between 1 and 60),
  postcode text not null check (postcode ~ '^\d{4}$'),
  state text not null check (state in ('NSW','VIC','QLD','WA','SA','TAS','ACT','NT')),
  lat double precision not null check (lat between -45 and -9),
  lng double precision not null check (lng between 110 and 156),
  travel_km int not null default 20 check (travel_km between 1 and 200),
  about text check (char_length(about) <= 1200),
  services text[] not null default '{}' check (cardinality(services) <= 20),
  experience text[] not null default '{}' check (cardinality(experience) <= 20),
  ages text[] not null default '{}' check (cardinality(ages) <= 6),
  quals text[] not null default '{}' check (cardinality(quals) <= 12),
  availability jsonb not null default '{}'::jsonb check (octet_length(availability::text) <= 2000),
  rate_min int check (rate_min between 0 and 500),
  rate_max int check (rate_max between 0 and 500),
  has_car boolean not null default false,
  has_licence boolean not null default false,
  insured boolean not null default false,
  ndis_registered boolean not null default false,
  languages text check (char_length(languages) <= 120),
  abn text check (abn is null or abn ~ '^\d{11}$'),
  wwc_state text check (wwc_state in ('NSW','VIC','QLD','WA','SA','TAS','ACT','NT')),
  wwc_number text check (char_length(wwc_number) <= 30),
  wwc_given text check (char_length(wwc_given) <= 60),
  wwc_family text check (char_length(wwc_family) <= 60),
  wwc_dob date,
  wwc_expiry date,
  wwc_doc text check (wwc_doc is null or char_length(wwc_doc) <= 120),
  ndis_number text check (char_length(ndis_number) <= 30),
  ndis_expiry date,
  consent_at timestamptz,
  avail_extra date[] not null default '{}',
  avail_away date[] not null default '{}',
  avail_updated_at timestamptz,
  status text not null default 'draft' check (status in ('draft','checking','live','review','hidden')),
  flags text[] not null default '{}',
  checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.workers enable row level security;
drop policy if exists "worker own read" on public.workers;
create policy "worker own read" on public.workers for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "worker own insert" on public.workers;
create policy "worker own insert" on public.workers for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "worker own update" on public.workers;
create policy "worker own update" on public.workers for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "worker own delete" on public.workers;
create policy "worker own delete" on public.workers for delete to authenticated using (user_id = auth.uid());
revoke all on public.workers from anon, authenticated;
grant select, delete on public.workers to authenticated;
-- Workers can edit their own details, but never their status, flags or check result
grant insert (user_id, first_name, photo_path, suburb, postcode, state, lat, lng, travel_km, about, services, experience, ages, quals, availability,
  rate_min, rate_max, has_car, has_licence, insured, ndis_registered, languages, abn, wwc_state, wwc_number, wwc_given, wwc_family, wwc_dob, wwc_expiry,
  wwc_doc, ndis_number, ndis_expiry, consent_at) on public.workers to authenticated;
grant update (first_name, photo_path, suburb, postcode, state, lat, lng, travel_km, about, services, experience, ages, quals, availability,
  rate_min, rate_max, has_car, has_licence, insured, ndis_registered, languages, abn, wwc_state, wwc_number, wwc_given, wwc_family, wwc_dob, wwc_expiry,
  wwc_doc, ndis_number, ndis_expiry, consent_at) on public.workers to authenticated;
grant all on public.workers to service_role;

-- Changing any check detail sends a live listing back for checking
create or replace function public.workers_touch() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and current_user = 'authenticated' and new.status in ('live','review') and (
      new.wwc_state is distinct from old.wwc_state or new.wwc_number is distinct from old.wwc_number or new.wwc_given is distinct from old.wwc_given
      or new.wwc_family is distinct from old.wwc_family or new.wwc_dob is distinct from old.wwc_dob or new.wwc_expiry is distinct from old.wwc_expiry
      or new.wwc_doc is distinct from old.wwc_doc or new.first_name is distinct from old.first_name or new.abn is distinct from old.abn) then
    new.status := 'checking'; new.flags := '{}';
  end if;
  return new;
end $$;
drop trigger if exists workers_touch on public.workers;
create trigger workers_touch before insert or update on public.workers for each row execute function public.workers_touch();

-- Ask for a check (the app then calls the carers function)
create or replace function public.worker_submit() returns text language plpgsql security definer set search_path = public as $$
declare s text;
begin
  update workers set status = 'checking', flags = '{}' where user_id = auth.uid() and status in ('draft','checking','live','review') returning status into s;
  return s;
end $$;
revoke all on function public.worker_submit() from public, anon;
grant execute on function public.worker_submit() to authenticated;

-- ---------- private files ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('worker-photos', 'worker-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('worker-docs', 'worker-docs', false, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 8388608, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

create or replace function public.worker_is_live(uid text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from workers w where w.user_id::text = uid and w.status = 'live' and w.wwc_expiry >= current_date) $$;
revoke all on function public.worker_is_live(text) from public, anon;
grant execute on function public.worker_is_live(text) to authenticated;

drop policy if exists "worker photo insert" on storage.objects;
create policy "worker photo insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'worker-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "worker photo read" on storage.objects;
create policy "worker photo read" on storage.objects for select to authenticated
  using (bucket_id = 'worker-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.worker_is_live((storage.foldername(name))[1]) or public.is_admin()));
drop policy if exists "worker photo delete" on storage.objects;
create policy "worker photo delete" on storage.objects for delete to authenticated
  using (bucket_id = 'worker-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "worker doc insert" on storage.objects;
create policy "worker doc insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'worker-docs' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "worker doc read" on storage.objects;
create policy "worker doc read" on storage.objects for select to authenticated
  using (bucket_id = 'worker-docs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "worker doc delete" on storage.objects;
create policy "worker doc delete" on storage.objects for delete to authenticated
  using (bucket_id = 'worker-docs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------- family requests ("looking for help") ----------
create table if not exists public.carer_requests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  suburb text not null check (char_length(suburb) between 1 and 60),
  postcode text not null check (postcode ~ '^\d{4}$'),
  state text not null check (state in ('NSW','VIC','QLD','WA','SA','TAS','ACT','NT')),
  lat double precision not null check (lat between -45 and -9),
  lng double precision not null check (lng between 110 and 156),
  days text[] not null default '{}' check (cardinality(days) <= 10),
  services text[] not null default '{}' check (cardinality(services) <= 20),
  age_band text check (age_band in ('0-5','6-9','10-12','13-17','18+')),
  needs text[] not null default '{}' check (cardinality(needs) <= 20),
  note text check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open','closed','review')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '60 days'
);
alter table public.carer_requests enable row level security;
drop policy if exists "request own" on public.carer_requests;
create policy "request own" on public.carer_requests for all to authenticated using (family_id = auth.uid() or public.is_admin()) with check (family_id = auth.uid());
revoke all on public.carer_requests from anon, authenticated;
grant select, insert, delete on public.carer_requests to authenticated;
grant update (suburb, postcode, state, lat, lng, days, services, age_band, needs, note, expires_at) on public.carer_requests to authenticated;
grant all on public.carer_requests to service_role;
create or replace function public.close_request(rid uuid) returns void language sql security definer set search_path = public as $$
  update carer_requests set status = 'closed' where id = rid and family_id = auth.uid() $$;
revoke all on function public.close_request(uuid) from public, anon;
grant execute on function public.close_request(uuid) to authenticated;

create or replace function public.check_request_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from carer_requests where family_id = new.family_id and status = 'open' and expires_at > now()) >= 3 then
    raise exception 'You can have 3 open requests at a time. Close one first.';
  end if;
  return new;
end $$;
drop trigger if exists request_limit on public.carer_requests;
create trigger request_limit before insert on public.carer_requests for each row execute function public.check_request_limit();
revoke execute on function public.check_request_limit() from public, anon;

-- ---------- conversations ----------
create table if not exists public.carer_threads (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references auth.users(id) on delete cascade,
  worker_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid references public.carer_requests(id) on delete set null,
  created_by uuid not null,
  family_ack_at timestamptz,
  family_name text check (char_length(family_name) <= 40),
  blocked_by uuid,
  last_at timestamptz not null default now(),
  family_read_at timestamptz,
  worker_read_at timestamptz,
  family_emailed_at timestamptz,
  worker_emailed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (family_id, worker_id),
  check (family_id <> worker_id)
);
alter table public.carer_threads enable row level security;
drop policy if exists "thread members read" on public.carer_threads;
create policy "thread members read" on public.carer_threads for select to authenticated using (auth.uid() in (family_id, worker_id) or public.is_admin());
revoke all on public.carer_threads from anon, authenticated;
grant select on public.carer_threads to authenticated;
grant all on public.carer_threads to service_role;

create table if not exists public.carer_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.carer_threads(id) on delete cascade,
  sender_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists carer_messages_thread on public.carer_messages (thread_id, created_at);
alter table public.carer_messages enable row level security;
drop policy if exists "messages members read" on public.carer_messages;
create policy "messages members read" on public.carer_messages for select to authenticated
  using (exists (select 1 from carer_threads t where t.id = thread_id and (auth.uid() in (t.family_id, t.worker_id) or public.is_admin())));
drop policy if exists "messages members send" on public.carer_messages;
create policy "messages members send" on public.carer_messages for insert to authenticated
  with check (sender_id = auth.uid() and exists (select 1 from carer_threads t where t.id = thread_id and auth.uid() in (t.family_id, t.worker_id) and t.blocked_by is null));
revoke all on public.carer_messages from anon, authenticated;
grant select on public.carer_messages to authenticated;
grant insert (thread_id, body) on public.carer_messages to authenticated;
grant all on public.carer_messages to service_role;

create or replace function public.carer_message_after() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from carer_messages where sender_id = new.sender_id and created_at > now() - interval '1 day') > 200 then
    raise exception 'You have sent a lot of messages today. Please try again tomorrow.';
  end if;
  update carer_threads set last_at = now(),
    family_read_at = case when family_id = new.sender_id then now() else family_read_at end,
    worker_read_at = case when worker_id = new.sender_id then now() else worker_read_at end
  where id = new.thread_id;
  return new;
end $$;
drop trigger if exists carer_message_after on public.carer_messages;
create trigger carer_message_after after insert on public.carer_messages for each row execute function public.carer_message_after();
revoke execute on function public.carer_message_after() from public, anon;

-- Start a conversation: a family with a live worker, or a live worker with a family's open request
create or replace function public.start_carer_thread(p_worker uuid, p_request uuid, p_body text, p_ack boolean, p_name text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); fam uuid; wkr uuid; tid uuid;
begin
  if me is null then raise exception 'Please sign in.'; end if;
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
revoke all on function public.start_carer_thread(uuid, uuid, text, boolean, text) from public, anon;
grant execute on function public.start_carer_thread(uuid, uuid, text, boolean, text) to authenticated;

create or replace function public.ack_carer_thread(tid uuid) returns void language sql security definer set search_path = public as $$
  update carer_threads set family_ack_at = coalesce(family_ack_at, now()) where id = tid and family_id = auth.uid() $$;
revoke all on function public.ack_carer_thread(uuid) from public, anon;
grant execute on function public.ack_carer_thread(uuid) to authenticated;

create or replace function public.read_carer_thread(tid uuid) returns void language sql security definer set search_path = public as $$
  update carer_threads set family_read_at = case when family_id = auth.uid() then now() else family_read_at end,
    worker_read_at = case when worker_id = auth.uid() then now() else worker_read_at end
  where id = tid and auth.uid() in (family_id, worker_id) $$;
revoke all on function public.read_carer_thread(uuid) from public, anon;
grant execute on function public.read_carer_thread(uuid) to authenticated;

create or replace function public.block_carer_thread(tid uuid, on_off boolean) returns void language sql security definer set search_path = public as $$
  update carer_threads set blocked_by = case when on_off then auth.uid() else null end
  where id = tid and auth.uid() in (family_id, worker_id) and (blocked_by is null or blocked_by = auth.uid()) $$;
revoke all on function public.block_carer_thread(uuid, boolean) from public, anon;
grant execute on function public.block_carer_thread(uuid, boolean) to authenticated;

-- Conversation list with the other person's first name (never an email)
create or replace function public.my_carer_threads() returns table (id uuid, role text, other_name text, other_photo text, other_suburb text,
  last_at timestamptz, unread boolean, blocked boolean, blocked_by_me boolean, last_body text, request_id uuid)
language sql stable security definer set search_path = public as $$
  select t.id, case when t.family_id = auth.uid() then 'family' else 'worker' end,
    case when t.family_id = auth.uid() then w.first_name else coalesce(t.family_name, 'A family') end,
    case when t.family_id = auth.uid() then w.photo_path end,
    case when t.family_id = auth.uid() then w.suburb else r.suburb end,
    t.last_at,
    (select max(m.created_at) from carer_messages m where m.thread_id = t.id and m.sender_id <> auth.uid())
      > coalesce(case when t.family_id = auth.uid() then t.family_read_at else t.worker_read_at end, '-infinity'),
    t.blocked_by is not null, t.blocked_by = auth.uid(),
    (select left(m.body, 120) from carer_messages m where m.thread_id = t.id order by m.created_at desc limit 1),
    t.request_id
  from carer_threads t
  left join workers w on w.user_id = t.worker_id
  left join carer_requests r on r.id = t.request_id
  where auth.uid() in (t.family_id, t.worker_id)
  order by t.last_at desc limit 200 $$;
revoke all on function public.my_carer_threads() from public, anon;
grant execute on function public.my_carer_threads() to authenticated;

-- Check details a family needs to check the worker themselves. Shared once the worker has replied in the conversation.
create or replace function public.thread_check_details(tid uuid) returns table (wwc_state text, wwc_number text, wwc_given text, wwc_family text,
  wwc_dob date, wwc_expiry date, ndis_number text, ndis_expiry date, abn text, shared boolean)
language plpgsql stable security definer set search_path = public as $$
declare t carer_threads;
begin
  select * into t from carer_threads where id = tid and family_id = auth.uid();
  if t.id is null then return; end if;
  if t.blocked_by is null and exists (select 1 from carer_messages m where m.thread_id = tid and m.sender_id = t.worker_id) then
    return query select w.wwc_state, w.wwc_number, w.wwc_given, w.wwc_family, case when w.wwc_state in ('NSW','NT') then w.wwc_dob end,
      w.wwc_expiry, w.ndis_number, w.ndis_expiry, w.abn, true from workers w where w.user_id = t.worker_id;
  else
    return query select w.wwc_state, null::text, null::text, null::text, null::date, w.wwc_expiry, null::text, w.ndis_expiry, null::text, false
      from workers w where w.user_id = t.worker_id;
  end if;
end $$;
revoke all on function public.thread_check_details(uuid) from public, anon;
grant execute on function public.thread_check_details(uuid) to authenticated;

-- ---------- search ----------
create or replace function public.km_between(a_lat double precision, a_lng double precision, b_lat double precision, b_lng double precision)
returns double precision language sql immutable as $$
  select 6371 * 2 * asin(least(1, sqrt(power(sin(radians(b_lat - a_lat) / 2), 2) + cos(radians(a_lat)) * cos(radians(b_lat)) * power(sin(radians(b_lng - a_lng) / 2), 2)))) $$;

create or replace function public.search_workers(p_lat double precision, p_lng double precision, p_km int)
returns table (user_id uuid, first_name text, photo_path text, suburb text, state text, dist_km numeric, travel_km int, about text,
  services text[], experience text[], ages text[], quals text[], availability jsonb, rate_min int, rate_max int, has_car boolean, has_licence boolean,
  insured boolean, ndis_registered boolean, languages text, wwc_state text, wwc_expiry date, ndis_cleared boolean, abn_given boolean, checked_at timestamptz, avail_extra date[], avail_away date[], avail_updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select w.user_id, w.first_name, w.photo_path, w.suburb, w.state, round(km_between(p_lat, p_lng, w.lat, w.lng)::numeric, 0), w.travel_km, w.about,
    w.services, w.experience, w.ages, w.quals, w.availability, w.rate_min, w.rate_max, w.has_car, w.has_licence, w.insured, w.ndis_registered, w.languages,
    w.wwc_state, w.wwc_expiry, coalesce(w.ndis_expiry >= current_date, false), w.abn is not null, w.checked_at, w.avail_extra, w.avail_away, w.avail_updated_at
  from workers w
  where auth.uid() is not null and w.status = 'live' and w.wwc_expiry >= current_date and w.user_id <> auth.uid()
    and km_between(p_lat, p_lng, w.lat, w.lng) <= least(greatest(p_km, 1), 300)
    and km_between(p_lat, p_lng, w.lat, w.lng) <= w.travel_km + 5
    and not exists (select 1 from carer_threads t where t.worker_id = w.user_id and t.family_id = auth.uid() and t.blocked_by = w.user_id)
  order by 6 limit 100 $$;
revoke all on function public.search_workers(double precision, double precision, int) from public, anon;
grant execute on function public.search_workers(double precision, double precision, int) to authenticated;

create or replace function public.worker_profile(p_id uuid)
returns table (user_id uuid, first_name text, photo_path text, suburb text, state text, travel_km int, about text,
  services text[], experience text[], ages text[], quals text[], availability jsonb, rate_min int, rate_max int, has_car boolean, has_licence boolean,
  insured boolean, ndis_registered boolean, languages text, wwc_state text, wwc_expiry date, ndis_cleared boolean, abn_given boolean, checked_at timestamptz, live boolean, avail_extra date[], avail_away date[], avail_updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select w.user_id, w.first_name, w.photo_path, w.suburb, w.state, w.travel_km, w.about, w.services, w.experience, w.ages, w.quals, w.availability,
    w.rate_min, w.rate_max, w.has_car, w.has_licence, w.insured, w.ndis_registered, w.languages, w.wwc_state, w.wwc_expiry,
    coalesce(w.ndis_expiry >= current_date, false), w.abn is not null, w.checked_at, (w.status = 'live' and w.wwc_expiry >= current_date), w.avail_extra, w.avail_away, w.avail_updated_at
  from workers w
  where auth.uid() is not null and w.user_id = p_id and (
    (w.status = 'live' and w.wwc_expiry >= current_date) or w.user_id = auth.uid() or public.is_admin()
    or exists (select 1 from carer_threads t where t.worker_id = w.user_id and t.family_id = auth.uid())) $$;
revoke all on function public.worker_profile(uuid) from public, anon;
grant execute on function public.worker_profile(uuid) to authenticated;

-- Open family requests near a live worker (no family names or details)
create or replace function public.search_requests(p_km int)
returns table (id uuid, suburb text, state text, dist_km numeric, days text[], services text[], age_band text, needs text[], note text, created_at timestamptz, contacted boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.suburb, r.state, round(km_between(w.lat, w.lng, r.lat, r.lng)::numeric, 0), r.days, r.services, r.age_band, r.needs, r.note, r.created_at,
    exists (select 1 from carer_threads t where t.family_id = r.family_id and t.worker_id = w.user_id)
  from workers w join carer_requests r on r.status = 'open' and r.expires_at > now() and r.family_id <> w.user_id
  where w.user_id = auth.uid() and w.status = 'live' and w.wwc_expiry >= current_date
    and km_between(w.lat, w.lng, r.lat, r.lng) <= least(greatest(p_km, 1), w.travel_km + 5, 300)
    and not exists (select 1 from carer_threads t where t.family_id = r.family_id and t.worker_id = w.user_id and t.blocked_by = r.family_id)
  order by 4 limit 100 $$;
revoke all on function public.search_requests(int) from public, anon;
grant execute on function public.search_requests(int) to authenticated;

-- ---------- reports ----------
create table if not exists public.carer_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  worker_id uuid references auth.users(id) on delete cascade,
  thread_id uuid references public.carer_threads(id) on delete set null,
  request_id uuid references public.carer_requests(id) on delete set null,
  reason text not null check (reason in ('safety','fake','inappropriate','spam','other')),
  details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  check (worker_id is not null or thread_id is not null or request_id is not null)
);
alter table public.carer_reports enable row level security;
drop policy if exists "report own read" on public.carer_reports;
create policy "report own read" on public.carer_reports for select to authenticated using (reporter_id = auth.uid() or public.is_admin());
drop policy if exists "report own add" on public.carer_reports;
create policy "report own add" on public.carer_reports for insert to authenticated with check (reporter_id = auth.uid());
revoke all on public.carer_reports from anon, authenticated;
grant select on public.carer_reports to authenticated;
grant insert (worker_id, thread_id, request_id, reason, details) on public.carer_reports to authenticated;
grant all on public.carer_reports to service_role;

-- A report hides the listing or request straight away until an admin looks at it
create or replace function public.carer_report_after() returns trigger language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if (select count(*) from carer_reports where reporter_id = new.reporter_id and created_at > now() - interval '1 day') > 10 then
    raise exception 'You have sent a lot of reports today. Email hello@spectrumhomeed.com if something is urgent.';
  end if;
  target := new.worker_id;
  if target is null and new.thread_id is not null then
    select case when t.family_id = new.reporter_id then t.worker_id end into target from carer_threads t where t.id = new.thread_id and new.reporter_id in (t.family_id, t.worker_id);
  end if;
  if target is not null and target <> new.reporter_id then
    update workers set status = 'review', flags = array(select distinct unnest(flags || array['reported'])) where user_id = target and status in ('live','checking');
  end if;
  if new.request_id is not null then update carer_requests set status = 'review' where id = new.request_id and status = 'open'; end if;
  return new;
end $$;
drop trigger if exists carer_report_after on public.carer_reports;
create trigger carer_report_after after insert on public.carer_reports for each row execute function public.carer_report_after();
revoke execute on function public.carer_report_after() from public, anon;

-- ---------- admin ----------
create or replace function public.admin_carers() returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return json_build_object(
    'workers', (select coalesce(json_agg(r order by r.status = 'review' desc, r.updated_at desc), '[]') from (
      select w.user_id, w.first_name, w.suburb, w.state, w.status, w.flags, w.wwc_state, w.wwc_number, w.wwc_given, w.wwc_family, w.wwc_expiry, w.wwc_doc,
        w.photo_path, w.abn, w.checked_at, w.updated_at, w.created_at, u.email
      from workers w join auth.users u on u.id = w.user_id where w.status <> 'draft' order by w.updated_at desc limit 300) r),
    'reports', (select coalesce(json_agg(r order by r.created_at desc), '[]') from (
      select c.id, c.reason, c.details, c.status, c.created_at, c.worker_id, c.thread_id, c.request_id, ru.email as reporter_email,
        (select first_name from workers where user_id = coalesce(c.worker_id, (select t.worker_id from carer_threads t where t.id = c.thread_id))) as worker_name
      from carer_reports c join auth.users ru on ru.id = c.reporter_id order by c.created_at desc limit 200) r),
    'counts', json_build_object('live', (select count(*) from workers where status = 'live' and wwc_expiry >= current_date),
      'review', (select count(*) from workers where status = 'review'), 'requests', (select count(*) from carer_requests where status = 'open' and expires_at > now()),
      'threads', (select count(*) from carer_threads)));
end $$;
revoke all on function public.admin_carers() from public, anon;
grant execute on function public.admin_carers() to authenticated;

create or replace function public.admin_set_worker(p_id uuid, p_status text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if p_status not in ('live','review','hidden') then raise exception 'bad status'; end if;
  update workers set status = p_status, flags = case when p_status = 'live' then '{}' else flags end,
    checked_at = case when p_status = 'live' then now() else checked_at end where user_id = p_id;
end $$;
revoke all on function public.admin_set_worker(uuid, text) from public, anon;
grant execute on function public.admin_set_worker(uuid, text) to authenticated;

create or replace function public.admin_close_report(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  update carer_reports set status = 'closed' where id = p_id;
end $$;
revoke all on function public.admin_close_report(uuid) from public, anon;
grant execute on function public.admin_close_report(uuid) to authenticated;
