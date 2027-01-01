-- Photos of a child's favourite things for the on-screen games. Stored small (about 360px, JPEG) right in the row,
-- so they follow the same sharing rules as the rest of the child's records.
create table if not exists public.play_pictures (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null default auth.uid(),
  child_id uuid not null references public.children(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 40),
  image text not null check (image like 'data:image/jpeg;base64,%' and char_length(image) <= 150000),
  created_at timestamptz not null default now()
);
create index if not exists play_pictures_child on public.play_pictures (child_id, created_at);
alter table public.play_pictures enable row level security;
drop policy if exists "shared select" on public.play_pictures;
drop policy if exists "shared insert" on public.play_pictures;
drop policy if exists "shared delete" on public.play_pictures;
create policy "shared select" on public.play_pictures for select using ((parent_id = auth.uid()) or can_view_child(child_id));
create policy "shared insert" on public.play_pictures for insert with check ((parent_id = auth.uid()) and can_view_child(child_id));
create policy "shared delete" on public.play_pictures for delete using ((parent_id = auth.uid()) or owns_child(child_id));
grant select, insert, delete on public.play_pictures to authenticated;
