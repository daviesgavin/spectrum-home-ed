-- Spectrum Home Ed: support worker directory, round 3 (feedback from a working support worker)
--  * availability in hour blocks (stored inside workers.availability jsonb, so no column change)
--  * overnight shifts (availability.night, also jsonb)
--  * car insurance type and public liability insurance expiry
--  * regular/ongoing vs one-off/casual work, for workers and for family requests
--  * family requests carry times of day and an overnight flag
-- Safe to run more than once.

alter table public.workers add column if not exists car_insurance text check (car_insurance in ('comprehensive','third_party','ctp_only'));
alter table public.workers add column if not exists insurance_expiry date;
alter table public.workers add column if not exists work_kinds text[] not null default '{regular}';
alter table public.workers drop constraint if exists workers_work_kinds_ok;
alter table public.workers add constraint workers_work_kinds_ok check (work_kinds <@ array['regular','casual']::text[] and cardinality(work_kinds) between 1 and 2);
grant insert (car_insurance, insurance_expiry, work_kinds) on public.workers to authenticated;
grant update (car_insurance, insurance_expiry, work_kinds) on public.workers to authenticated;

alter table public.carer_requests add column if not exists times text[] not null default '{}';
alter table public.carer_requests add column if not exists overnight boolean not null default false;
alter table public.carer_requests add column if not exists kind text not null default 'regular';
alter table public.carer_requests drop constraint if exists carer_requests_times_ok;
alter table public.carer_requests add constraint carer_requests_times_ok check (cardinality(times) <= 4
  and array_to_string(times, ',') ~ '^(([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d(,|$))*$');
alter table public.carer_requests drop constraint if exists carer_requests_kind_ok;
alter table public.carer_requests add constraint carer_requests_kind_ok check (kind in ('regular','casual','either'));
grant update (times, overnight, kind) on public.carer_requests to authenticated;

drop function if exists public.search_workers(double precision, double precision, int);
drop function if exists public.worker_profile(uuid);
drop function if exists public.search_requests(int);

create or replace function public.search_workers(p_lat double precision, p_lng double precision, p_km int)
returns table (user_id uuid, first_name text, photo_path text, suburb text, state text, dist_km numeric, travel_km int, about text,
  services text[], experience text[], ages text[], quals text[], availability jsonb, rate_min int, rate_max int, has_car boolean, has_licence boolean,
  insured boolean, ndis_registered boolean, languages text, wwc_state text, wwc_expiry date, ndis_cleared boolean, abn_given boolean, checked_at timestamptz,
  avail_extra date[], avail_away date[], avail_updated_at timestamptz, car_insurance text, insurance_expiry date, work_kinds text[])
language sql stable security definer set search_path = public as $$
  select w.user_id, w.first_name, w.photo_path, w.suburb, w.state, round(km_between(p_lat, p_lng, w.lat, w.lng)::numeric, 0), w.travel_km, w.about,
    w.services, w.experience, w.ages, w.quals, w.availability, w.rate_min, w.rate_max, w.has_car, w.has_licence, w.insured, w.ndis_registered, w.languages,
    w.wwc_state, w.wwc_expiry, coalesce(w.ndis_expiry >= current_date, false), w.abn is not null, w.checked_at, w.avail_extra, w.avail_away, w.avail_updated_at,
    w.car_insurance, w.insurance_expiry, w.work_kinds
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
  insured boolean, ndis_registered boolean, languages text, wwc_state text, wwc_expiry date, ndis_cleared boolean, abn_given boolean, checked_at timestamptz, live boolean,
  avail_extra date[], avail_away date[], avail_updated_at timestamptz, car_insurance text, insurance_expiry date, work_kinds text[])
language sql stable security definer set search_path = public as $$
  select w.user_id, w.first_name, w.photo_path, w.suburb, w.state, w.travel_km, w.about, w.services, w.experience, w.ages, w.quals, w.availability,
    w.rate_min, w.rate_max, w.has_car, w.has_licence, w.insured, w.ndis_registered, w.languages, w.wwc_state, w.wwc_expiry,
    coalesce(w.ndis_expiry >= current_date, false), w.abn is not null, w.checked_at, (w.status = 'live' and w.wwc_expiry >= current_date), w.avail_extra, w.avail_away, w.avail_updated_at,
    w.car_insurance, w.insurance_expiry, w.work_kinds
  from workers w
  where auth.uid() is not null and w.user_id = p_id and (
    (w.status = 'live' and w.wwc_expiry >= current_date) or w.user_id = auth.uid() or public.is_admin()
    or exists (select 1 from carer_threads t where t.worker_id = w.user_id and t.family_id = auth.uid())) $$;
revoke all on function public.worker_profile(uuid) from public, anon;
grant execute on function public.worker_profile(uuid) to authenticated;

create or replace function public.search_requests(p_km int)
returns table (id uuid, suburb text, state text, dist_km numeric, days text[], services text[], age_band text, needs text[], note text, created_at timestamptz, contacted boolean,
  times text[], overnight boolean, kind text)
language sql stable security definer set search_path = public as $$
  select r.id, r.suburb, r.state, round(km_between(w.lat, w.lng, r.lat, r.lng)::numeric, 0), r.days, r.services, r.age_band, r.needs, r.note, r.created_at,
    exists (select 1 from carer_threads t where t.family_id = r.family_id and t.worker_id = w.user_id), r.times, r.overnight, r.kind
  from workers w join carer_requests r on r.status = 'open' and r.expires_at > now() and r.family_id <> w.user_id
  where w.user_id = auth.uid() and w.status = 'live' and w.wwc_expiry >= current_date
    and km_between(w.lat, w.lng, r.lat, r.lng) <= least(greatest(p_km, 1), w.travel_km + 5, 300)
    and not exists (select 1 from carer_threads t where t.family_id = r.family_id and t.worker_id = w.user_id and t.blocked_by = r.family_id)
  order by 4 limit 100 $$;
revoke all on function public.search_requests(int) from public, anon;
grant execute on function public.search_requests(int) to authenticated;
