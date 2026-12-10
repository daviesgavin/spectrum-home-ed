-- Spectrum Home Ed: words and phrases record, regulation tracker, visual schedules
-- Safe to run more than once.

-- New words and phrases a child uses (spoken, signed, AAC, gesture, script)
create table if not exists public.comm_words (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 200),
  how text not null check (how in ('spoken','sign','aac','gesture','script','other')),
  context text check (char_length(context) <= 300),
  noted_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists comm_words_child on public.comm_words (child_id, noted_on desc);

-- Regulation: how the child was, what set it off, what helped
create table if not exists public.regulation_logs (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  state text not null check (state in ('calm','low','wound','over')),
  triggers text[] not null default '{}' check (cardinality(triggers) <= 12),
  helped text[] not null default '{}' check (cardinality(helped) <= 12),
  note text check (char_length(note) <= 300),
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists regulation_logs_child on public.regulation_logs (child_id, logged_at desc);

-- Saved visual schedules and First/Then boards
create table if not exists public.visual_schedules (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  child_id uuid not null references public.children(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  content jsonb not null check (pg_column_size(content) < 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists visual_schedules_child on public.visual_schedules (child_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['comm_words','regulation_logs','visual_schedules'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all using (parent_id = auth.uid()) with check (parent_id = auth.uid())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Every row must belong to a child of the same account (and keep each list a sensible size)
create or replace function public.check_tool_child() returns trigger language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not exists (select 1 from public.children c where c.id = new.child_id and c.parent_id = new.parent_id) then
    raise exception 'child does not belong to this account';
  end if;
  if tg_op = 'INSERT' then
    execute format('select count(*) from public.%I where child_id = $1', tg_table_name) into n using new.child_id;
    if n >= (case tg_table_name when 'visual_schedules' then 100 else 5000 end) then
      raise exception 'This list is full. Delete some old entries to add more.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists comm_words_check on public.comm_words;
create trigger comm_words_check before insert or update on public.comm_words for each row execute function public.check_tool_child();
drop trigger if exists regulation_logs_check on public.regulation_logs;
create trigger regulation_logs_check before insert or update on public.regulation_logs for each row execute function public.check_tool_child();
drop trigger if exists visual_schedules_check on public.visual_schedules;
create trigger visual_schedules_check before insert or update on public.visual_schedules for each row execute function public.check_tool_child();
