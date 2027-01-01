-- On-screen games: one row per finished round, so parents can see progress.
create table if not exists public.play_sessions (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null default auth.uid(),
  child_id uuid not null references public.children(id) on delete cascade,
  activity text not null check (char_length(activity) <= 40),
  topic text check (char_length(topic) <= 40),
  trials smallint not null check (trials between 0 and 100),
  correct smallint not null check (correct between 0 and 100),
  first_try smallint not null default 0 check (first_try between 0 and 100),
  level smallint not null default 2 check (level between 1 and 8),
  created_at timestamptz not null default now()
);
create index if not exists play_sessions_child on public.play_sessions (child_id, created_at desc);
alter table public.play_sessions enable row level security;
drop policy if exists "shared select" on public.play_sessions;
drop policy if exists "shared insert" on public.play_sessions;
drop policy if exists "shared delete" on public.play_sessions;
create policy "shared select" on public.play_sessions for select using ((parent_id = auth.uid()) or can_view_child(child_id));
create policy "shared insert" on public.play_sessions for insert with check ((parent_id = auth.uid()) and can_view_child(child_id));
create policy "shared delete" on public.play_sessions for delete using ((parent_id = auth.uid()) or owns_child(child_id));
grant select, insert, delete on public.play_sessions to authenticated;
