-- Spectrum Home Ed: the scheduled support helper (runs every 2 hours).
-- It can only: read new help messages (no names or emails), reply to the person who sent one, or flag one to Gavin.
-- Each call needs the helper token kept in app_settings (key 'helper_token').
alter table public.feedback add column if not exists helper_seen_at timestamptz;
alter table public.feedback add column if not exists helper_note text check (char_length(helper_note) <= 2000);

create or replace function public.helper_ok(t text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_settings where key = 'helper_token' and value #>> '{}' = t and length(t) >= 24);
$$;
revoke all on function public.helper_ok(text) from public, anon, authenticated;

create or replace function public.helper_feedback(t text) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not helper_ok(t) then raise exception 'not allowed'; end if;
  return (select coalesce(json_agg(r order by r.created_at), '[]') from (
    select f.id, f.created_at, f.kind, f.comment, f.page, f.device, f.reply_ok, coalesce(array_length(f.shots, 1), 0) as screenshots,
      case when u.raw_user_meta_data->>'account_type' = 'pro' then 'professional' else 'parent' end as account
    from feedback f join auth.users u on u.id = f.user_id
    where f.kind in ('problem', 'question') and coalesce(f.status, 'new') <> 'done' and f.helper_seen_at is null
      and f.created_at > now() - interval '21 days'
    order by f.created_at limit 20) r);
end $$;

create or replace function public.helper_reply(t text, p_id uuid, p_subject text, p_text text) returns bigint
language plpgsql security definer set search_path = public as $$
declare f record; rid bigint;
begin
  if not helper_ok(t) then raise exception 'not allowed'; end if;
  select * into f from feedback where id = p_id;
  if f is null then raise exception 'message not found'; end if;
  if f.reply_ok is false then raise exception 'this person asked not to get a reply'; end if;
  if f.replied_at is not null and f.replied_at > now() - interval '1 hour' then raise exception 'already replied in the last hour'; end if;
  select net.http_post(url := 'https://tisidhzgcntvsybzwhog.supabase.co/functions/v1/reminders',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-key', (select value #>> '{}' from app_settings where key = 'cron_token')),
    body := jsonb_build_object('send', jsonb_build_object('feedback_id', p_id, 'subject', p_subject, 'text', p_text))) into rid;
  update feedback set helper_seen_at = now(), helper_note = 'replied' where id = p_id;
  return rid;
end $$;

create or replace function public.helper_flag(t text, p_id uuid, p_note text) returns bigint
language plpgsql security definer set search_path = public as $$
declare f record; rid bigint;
begin
  if not helper_ok(t) then raise exception 'not allowed'; end if;
  select * into f from feedback where id = p_id;
  if f is null then raise exception 'message not found'; end if;
  update feedback set helper_seen_at = now(), helper_note = left(p_note, 2000) where id = p_id;
  select net.http_post(url := 'https://tisidhzgcntvsybzwhog.supabase.co/functions/v1/reminders',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-key', (select value #>> '{}' from app_settings where key = 'cron_token')),
    body := jsonb_build_object('send', jsonb_build_object('to', 'daviesgavin@hotmail.com', 'copy_admins', false,
      'subject', '[Support helper] A help message needs you',
      'text', 'The support helper looked at a help message and needs you to decide.' || E'\n\n' || left(p_note, 2000) || E'\n\n'
        || 'Their message: ' || coalesce(f.comment, '(none)') || E'\n\n' || 'Open the admin dashboard to reply: https://spectrumhomeed.com/app/#/admin'))) into rid;
  return rid;
end $$;

create or replace function public.helper_result(t text, p_req bigint) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not helper_ok(t) then raise exception 'not allowed'; end if;
  return (select json_build_object('status', status_code, 'body', left(content::text, 300)) from net._http_response where id = p_req);
end $$;

revoke all on function public.helper_feedback(text), public.helper_reply(text,uuid,text,text), public.helper_flag(text,uuid,text), public.helper_result(text,bigint) from public;
grant execute on function public.helper_feedback(text), public.helper_reply(text,uuid,text,text), public.helper_flag(text,uuid,text), public.helper_result(text,bigint) to anon;
