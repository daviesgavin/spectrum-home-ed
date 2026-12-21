-- NOT YET APPLIED: Supabase approval prompt timed out on 21 Dec 2026.
-- Spectrum Home Ed: stop the free personalised plan and the refer-a-friend free month being claimed again and again with new emails.
-- We never store IP addresses: the edge functions keep only a one-way scrambled code (HMAC) of the IP and of a random device ID,
-- deleted after 90 days, and used for nothing else.

create table if not exists public.abuse_marks (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('free_plan', 'seen')),
  ip_hash text,
  dev_hash text,
  created_at timestamptz not null default now()
);
create index if not exists abuse_marks_ip on public.abuse_marks (ip_hash, created_at);
create index if not exists abuse_marks_dev on public.abuse_marks (dev_hash, created_at);
create index if not exists abuse_marks_user on public.abuse_marks (user_id, created_at);
alter table public.abuse_marks enable row level security;
revoke all on public.abuse_marks from anon, authenticated;
grant all on public.abuse_marks to service_role;

-- Same mailbox written differently: Gmail ignores dots, and most providers ignore a +tag.
create or replace function public.norm_email(e text) returns text language sql immutable as $$
  select case
    when split_part(lower(e), '@', 2) in ('gmail.com', 'googlemail.com')
      then replace(split_part(split_part(lower(e), '@', 1), '+', 1), '.', '') || '@gmail.com'
    else split_part(split_part(lower(e), '@', 1), '+', 1) || '@' || split_part(lower(e), '@', 2) end $$;

-- Record that this account was seen on this connection and device (at most once a day), and tidy up old marks.
create or replace function public.record_mark(p_user uuid, p_kind text, p_ip text, p_dev text) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_kind = 'free_plan' or not exists (select 1 from abuse_marks where user_id = p_user and kind = p_kind and ip_hash is not distinct from p_ip
      and dev_hash is not distinct from p_dev and created_at > now() - interval '1 day') then
    insert into abuse_marks (user_id, kind, ip_hash, dev_hash) values (p_user, p_kind, p_ip, p_dev);
  end if;
  delete from abuse_marks where created_at < now() - interval '90 days';
end $$;

-- Why this account can't have the free personalised plan, or null if it can.
create or replace function public.free_plan_blocked(p_user uuid, p_ip text, p_dev text) returns text language plpgsql stable security definer set search_path = public as $$
declare me text;
begin
  select public.norm_email(email) into me from auth.users where id = p_user;
  if exists (select 1 from auth.users u where u.id <> p_user and public.norm_email(u.email) = me
      and exists (select 1 from generations g where g.parent_id = u.id)) then return 'email'; end if;
  if p_dev is not null and exists (select 1 from abuse_marks where kind = 'free_plan' and dev_hash = p_dev and user_id <> p_user
      and created_at > now() - interval '90 days') then return 'device'; end if;
  if p_ip is not null and (select count(distinct user_id) from abuse_marks where kind = 'free_plan' and ip_hash = p_ip and user_id <> p_user
      and created_at > now() - interval '30 days') >= 2 then return 'network'; end if;
  return null;
end $$;

-- Is a referred "friend" really the person who referred them?
create or replace function public.referral_suspect(p_friend uuid, p_ip text, p_dev text) returns boolean language plpgsql stable security definer set search_path = public as $$
declare r uuid;
begin
  select referrer_id into r from referrals where friend_id = p_friend;
  if r is null then return false; end if;
  return public.norm_email((select email from auth.users where id = r)) = public.norm_email((select email from auth.users where id = p_friend))
    or exists (select 1 from abuse_marks m where m.user_id = r and m.created_at > now() - interval '90 days'
      and ((p_dev is not null and m.dev_hash = p_dev) or (p_ip is not null and m.ip_hash = p_ip)));
end $$;

revoke all on function public.record_mark(uuid, text, text, text), public.free_plan_blocked(uuid, text, text), public.referral_suspect(uuid, text, text) from public, anon, authenticated;
grant execute on function public.record_mark(uuid, text, text, text), public.free_plan_blocked(uuid, text, text), public.referral_suspect(uuid, text, text) to service_role;
