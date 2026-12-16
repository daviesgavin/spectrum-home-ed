-- Spectrum Home Ed: "Help & feedback" (any time, with up to 3 screenshots).
-- Builds on feedback.sql. Screenshots live in a private "feedback" bucket under <user id>/...

alter table public.feedback add column if not exists kind text check (kind in ('problem','idea','question','thanks','checkin'));
alter table public.feedback add column if not exists page text check (char_length(page) <= 200);
alter table public.feedback add column if not exists device text check (char_length(device) <= 300);
alter table public.feedback add column if not exists reply_ok boolean not null default true;
alter table public.feedback add column if not exists shots text[] not null default '{}' check (cardinality(shots) <= 3);
alter table public.feedback add column if not exists status text not null default 'new' check (status in ('new','done'));

-- Screenshots must sit in the sender's own folder
create or replace function public.feedback_shots_ok(uid uuid, s text[]) returns boolean language sql immutable as $$
  select coalesce(bool_and(x like uid::text || '/%' and x !~ '\.\.'), true) from unnest(s) x $$;
alter table public.feedback drop constraint if exists feedback_shots_own;
alter table public.feedback add constraint feedback_shots_own check (public.feedback_shots_ok(user_id, shots));

-- No more than 20 messages a day per account, so it can't be used to fill the database
create or replace function public.check_feedback_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.feedback where user_id = new.user_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Thanks! You have sent a lot of messages today. Please try again tomorrow, or email hello@spectrumhomeed.com.';
  end if;
  return new;
end $$;
drop trigger if exists feedback_limit on public.feedback;
create trigger feedback_limit before insert on public.feedback for each row execute function public.check_feedback_limit();
revoke execute on function public.check_feedback_limit() from public, anon;

-- Admins can mark a message done
drop policy if exists "admin update feedback" on public.feedback;
create policy "admin update feedback" on public.feedback for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant update (status) on public.feedback to authenticated;

-- Private bucket: images only, 5 MB each
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback', 'feedback', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "feedback shots insert" on storage.objects;
create policy "feedback shots insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'feedback' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "feedback shots read" on storage.objects;
create policy "feedback shots read" on storage.objects for select to authenticated
  using (bucket_id = 'feedback' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "feedback shots delete" on storage.objects;
create policy "feedback shots delete" on storage.objects for delete to authenticated
  using (bucket_id = 'feedback' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

create or replace function public.admin_feedback() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return (select coalesce(json_agg(r order by r.created_at desc), '[]') from (
    select f.id, f.created_at, f.rating, f.comment, f.quote_ok, f.quote_name, f.kind, f.page, f.device, f.reply_ok, f.shots, f.status, u.email,
      case when u.raw_user_meta_data->>'account_type' = 'pro' then 'pro' else 'family' end as type
    from feedback f join auth.users u on u.id = f.user_id order by f.created_at desc limit 200) r);
end $$;
revoke all on function public.admin_feedback() from public, anon;
grant execute on function public.admin_feedback() to authenticated;
