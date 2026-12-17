-- Spectrum Home Ed: public counts for the support worker page ("6 families looking near Joondalup").
-- Counts only, never details. Small numbers (under 3) come back as null so nobody can be singled out.
-- Requests and listings only hold a suburb's centre point, so a count can't reveal more than a suburb.
create or replace function public.public_carer_counts(p_lat double precision default null, p_lng double precision default null)
returns json language sql stable security definer set search_path = public as $$
  with r as (select lat, lng from carer_requests where status = 'open' and expires_at > now()),
       w as (select lat, lng from workers where status = 'live' and wwc_expiry >= current_date),
       n as (select
         (select count(*) from r) all_requests,
         (select count(*) from w) all_workers,
         case when p_lat is null or p_lng is null then null else (select count(*) from r where km_between(p_lat, p_lng, r.lat, r.lng) <= 25) end near_requests,
         case when p_lat is null or p_lng is null then null else (select count(*) from w where km_between(p_lat, p_lng, w.lat, w.lng) <= 25) end near_workers)
  select json_build_object(
    'all_requests', case when all_requests >= 3 then all_requests end,
    'all_workers', case when all_workers >= 3 then all_workers end,
    'near_requests', case when near_requests >= 3 then near_requests end,
    'near_workers', case when near_workers >= 3 then near_workers end) from n $$;
revoke all on function public.public_carer_counts(double precision, double precision) from public;
grant execute on function public.public_carer_counts(double precision, double precision) to anon, authenticated;
