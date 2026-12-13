-- Spectrum Home Ed: in-app feedback ("How's it going?")
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rating int check (rating between 1 and 5),
  comment text check (char_length(comment) <= 2000),
  quote_ok boolean not null default false,
  quote_name text check (char_length(quote_name) <= 60),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
drop policy if exists "add own feedback" on public.feedback;
create policy "add own feedback" on public.feedback for insert with check (user_id = auth.uid());
drop policy if exists "read own feedback" on public.feedback;
create policy "read own feedback" on public.feedback for select using (user_id = auth.uid() or public.is_admin());
grant select, insert on public.feedback to authenticated;
grant all on public.feedback to service_role;

create or replace function public.admin_feedback() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return (select coalesce(json_agg(r order by r.created_at desc), '[]') from (
    select f.created_at, f.rating, f.comment, f.quote_ok, f.quote_name, u.email,
      case when u.raw_user_meta_data->>'account_type' = 'pro' then 'pro' else 'family' end as type
    from feedback f join auth.users u on u.id = f.user_id order by f.created_at desc limit 200) r);
end $$;
revoke all on function public.admin_feedback() from public, anon;
grant execute on function public.admin_feedback() to authenticated;
