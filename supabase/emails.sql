-- Spectrum Home Ed: emails sent by the admins (or the scheduled helper) from hello@spectrumhomeed.com, through Resend.
-- The "reminders" edge function does the sending; this keeps a record and marks help messages as answered.
alter table public.feedback add column if not exists replied_at timestamptz;
alter table public.feedback add column if not exists reply_text text check (char_length(reply_text) <= 8000);

create table if not exists public.admin_emails (
  id bigint generated always as identity primary key,
  sent_at timestamptz not null default now(),
  sent_by text,                         -- admin email, or 'helper' for the scheduled helper
  to_email text not null,
  subject text not null,
  body text not null,
  feedback_id uuid references public.feedback(id) on delete set null,
  resend_id text
);
alter table public.admin_emails enable row level security;
drop policy if exists admin_emails_read on public.admin_emails;
create policy admin_emails_read on public.admin_emails for select to authenticated using (public.is_admin());
revoke insert, update, delete on public.admin_emails from anon, authenticated;

create or replace function public.admin_feedback() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return (select coalesce(json_agg(r order by r.created_at desc), '[]') from (
    select f.id, f.created_at, f.rating, f.comment, f.quote_ok, f.quote_name, f.kind, f.page, f.device, f.reply_ok, f.shots, f.status, f.replied_at, f.reply_text, u.email,
      case when u.raw_user_meta_data->>'account_type' = 'pro' then 'pro' else 'family' end as type
    from feedback f join auth.users u on u.id = f.user_id order by f.created_at desc limit 200) r);
end $$;
revoke all on function public.admin_feedback() from public, anon;
grant execute on function public.admin_feedback() to authenticated;

create or replace function public.admin_sent_emails() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return (select coalesce(json_agg(r order by r.sent_at desc), '[]') from (
    select id, sent_at, sent_by, to_email, subject, left(body, 300) as body, feedback_id from admin_emails order by sent_at desc limit 50) r);
end $$;
revoke all on function public.admin_sent_emails() from public, anon;
grant execute on function public.admin_sent_emails() to authenticated;

-- The edge function writes the log with the service role.
grant select, insert, update on public.admin_emails to service_role;
grant usage, select on all sequences in schema public to service_role;
