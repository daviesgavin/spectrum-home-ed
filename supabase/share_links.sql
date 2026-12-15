-- Share links: a private, read-only snapshot of a plan, report, portfolio,
-- state document or registration pack, opened by anyone who has the link.
-- The owner can switch a link off at any time; links can expire.

create table if not exists public.share_links (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default encode(gen_random_bytes(16), 'hex'),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  kind text not null check (kind in ('plan','report','portfolio','program','pack')),
  title text not null check (char_length(title) between 1 and 200),
  html text not null check (octet_length(html) <= 800000),
  css text not null default '' check (octet_length(css) <= 200000),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  views integer not null default 0
);
create index if not exists share_links_owner_idx on public.share_links(owner_id, created_at desc);
create index if not exists share_links_child_idx on public.share_links(child_id);

alter table public.share_links enable row level security;

drop policy if exists "share own select" on public.share_links;
create policy "share own select" on public.share_links for select to authenticated using (owner_id = auth.uid());
drop policy if exists "share own insert" on public.share_links;
create policy "share own insert" on public.share_links for insert to authenticated
  with check (owner_id = auth.uid() and public.can_view_child(child_id));
drop policy if exists "share own update" on public.share_links;
create policy "share own update" on public.share_links for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "share own delete" on public.share_links;
create policy "share own delete" on public.share_links for delete to authenticated using (owner_id = auth.uid());

revoke all on public.share_links from anon;
-- The owner may only switch a link off or change its expiry, not rewrite it.
revoke update on public.share_links from authenticated;
grant select, insert, delete on public.share_links to authenticated;
grant update (revoked_at, expires_at) on public.share_links to authenticated;

-- At most 300 links per account, so the table can't be used as free hosting.
create or replace function public.check_share_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.share_links where owner_id = new.owner_id) >= 300 then
    raise exception 'You have 300 share links. Delete some old ones first.';
  end if;
  return new;
end $$;
drop trigger if exists share_limit on public.share_links;
create trigger share_limit before insert on public.share_links for each row execute function public.check_share_limit();

-- Anyone with the token can read the snapshot, while it is live.
create or replace function public.get_share(t text)
returns table (title text, kind text, html text, css text, created_at timestamptz, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if t is null or t !~ '^[0-9a-f]{32}$' then return; end if;
  update public.share_links s set views = s.views + 1
   where s.token = t and s.revoked_at is null and (s.expires_at is null or s.expires_at > now());
  return query
    select s.title, s.kind, s.html, s.css, s.created_at, s.expires_at from public.share_links s
     where s.token = t and s.revoked_at is null and (s.expires_at is null or s.expires_at > now());
end $$;
revoke all on function public.get_share(text) from public;
grant execute on function public.get_share(text) to anon, authenticated;
