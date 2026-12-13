-- Spectrum Home Ed: approved summaries of professional reports (the original report is never stored)
-- Safe to run more than once. Uses check_tool_child() from tools.sql.
create table if not exists public.child_insights (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  report_month text check (report_month is null or report_month ~ '^\d{4}-\d{2}$'),
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 40 and pg_column_size(items) < 30000),
  use_in_plans boolean not null default true,
  consent_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists child_insights_child on public.child_insights (child_id, created_at desc);
alter table public.child_insights enable row level security;
drop policy if exists "own rows" on public.child_insights;
create policy "own rows" on public.child_insights for all using (parent_id = auth.uid()) with check (parent_id = auth.uid());
grant select, insert, update, delete on public.child_insights to authenticated;
grant all on public.child_insights to service_role;
drop trigger if exists child_insights_check on public.child_insights;
create trigger child_insights_check before insert or update on public.child_insights for each row execute function public.check_tool_child();
