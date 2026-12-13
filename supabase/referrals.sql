-- Spectrum Home Ed: refer a friend. A friend who signs up with your link gets their first month free (a 30-day trial);
-- when they first pay, you get a month's credit on your Stripe balance (or a free month when you subscribe).
-- Switched on and off with app_settings.referrals_on (starts off).
create table if not exists public.referrals (
  friend_id uuid primary key references auth.users(id) on delete cascade,
  referrer_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'signed_up' check (status in ('signed_up','rewarded','reward_pending','reward_used')),
  reward_cents int,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz
);
create index if not exists referrals_referrer on public.referrals (referrer_id);
alter table public.referrals enable row level security;
drop policy if exists "see own referrals" on public.referrals;
create policy "see own referrals" on public.referrals for select using (referrer_id = auth.uid() or friend_id = auth.uid());
grant select on public.referrals to authenticated;
grant all on public.referrals to service_role;
insert into public.app_settings (key, value) values ('referrals_on', 'false') on conflict (key) do nothing;

create or replace function public.ref_code(uid uuid) returns text language sql immutable as $$
  select upper(substr(md5(uid::text || ':she-ref'), 1, 8));
$$;

create or replace function public.my_referral() returns json language plpgsql stable security definer set search_path = public as $$
begin
  return json_build_object(
    'enabled', coalesce((select value = 'true'::jsonb from app_settings where key = 'referrals_on'), false),
    'code', public.ref_code(auth.uid()),
    'signed_up', (select count(*) from referrals where referrer_id = auth.uid()),
    'rewarded', (select count(*) from referrals where referrer_id = auth.uid() and status in ('rewarded','reward_pending','reward_used')));
end $$;
revoke all on function public.my_referral() from public, anon;
grant execute on function public.my_referral() to authenticated;

-- Called once by a new account that arrived with someone's link
create or replace function public.record_referral(code text) returns boolean language plpgsql security definer set search_path = public as $$
declare ref uuid; me timestamptz;
begin
  if not coalesce((select value = 'true'::jsonb from app_settings where key = 'referrals_on'), false) then return false; end if;
  if exists (select 1 from referrals where friend_id = auth.uid()) then return false; end if;
  select created_at into me from auth.users where id = auth.uid();
  if me is null or me < now() - interval '14 days' then return false; end if;               -- only new accounts
  if exists (select 1 from subscriptions where user_id = auth.uid()) then return false; end if; -- never subscribed before
  select id into ref from auth.users where public.ref_code(id) = upper(trim(code)) limit 1;
  if ref is null or ref = auth.uid() then return false; end if;
  insert into referrals (friend_id, referrer_id) values (auth.uid(), ref);
  return true;
end $$;
revoke all on function public.record_referral(text) from public, anon;
grant execute on function public.record_referral(text) to authenticated;
