-- Spectrum Home Ed: support worker date calendar (extra free days, away days) and "availability updated" stamp.
alter table public.workers add column if not exists avail_extra date[] not null default '{}' check (cardinality(avail_extra) <= 120);
alter table public.workers add column if not exists avail_away date[] not null default '{}' check (cardinality(avail_away) <= 120);
alter table public.workers add column if not exists avail_updated_at timestamptz;
grant insert (avail_extra, avail_away) on public.workers to authenticated;
grant update (avail_extra, avail_away) on public.workers to authenticated;

-- Keep the stamp honest and clear out past dates
create or replace function public.workers_avail() returns trigger language plpgsql as $$
begin
  new.avail_extra := array(select distinct d from unnest(coalesce(new.avail_extra, '{}')) d where d >= current_date and d <= current_date + 400 order by d);
  new.avail_away := array(select distinct d from unnest(coalesce(new.avail_away, '{}')) d where d >= current_date and d <= current_date + 400 order by d);
  if tg_op = 'INSERT' or new.availability is distinct from old.availability or new.avail_extra is distinct from old.avail_extra or new.avail_away is distinct from old.avail_away then
    new.avail_updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists workers_avail on public.workers;
create trigger workers_avail before insert or update on public.workers for each row execute function public.workers_avail();

-- "My availability is still right"
create or replace function public.worker_confirm_availability() returns void language sql security definer set search_path = public as $$
  update workers set avail_updated_at = now() where user_id = auth.uid() $$;
revoke all on function public.worker_confirm_availability() from public, anon;
grant execute on function public.worker_confirm_availability() to authenticated;

drop function if exists public.search_workers(double precision, double precision, int);
drop function if exists public.worker_profile(uuid);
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

