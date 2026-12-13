-- Spectrum Home Ed: saved social stories. Uses check_tool_child() from tools.sql.
create table if not exists public.social_stories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  content jsonb not null check (pg_column_size(content) < 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists social_stories_child on public.social_stories (child_id, created_at desc);
alter table public.social_stories enable row level security;
drop policy if exists "own rows" on public.social_stories;
create policy "own rows" on public.social_stories for all using (parent_id = auth.uid()) with check (parent_id = auth.uid());
grant select, insert, update, delete on public.social_stories to authenticated;
grant all on public.social_stories to service_role;
drop trigger if exists social_stories_check on public.social_stories;
create trigger social_stories_check before insert or update on public.social_stories for each row execute function public.check_tool_child();
