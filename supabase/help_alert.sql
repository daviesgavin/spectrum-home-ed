-- Spectrum Home Ed: email the admins when a help or feedback message arrives.
-- Calls the "reminders" edge function with the cron key; it looks up the message and sends the email.
-- A failed call never stops the message being saved.
create or replace function public.feedback_alert() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://tisidhzgcntvsybzwhog.supabase.co/functions/v1/reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select value #>> '{}' from public.app_settings where key = 'cron_token')),
    body := jsonb_build_object('help_id', new.id),
    timeout_milliseconds := 15000);
  return new;
exception when others then
  return new;
end $$;
revoke all on function public.feedback_alert() from public, anon, authenticated;

drop trigger if exists feedback_alert on public.feedback;
create trigger feedback_alert after insert on public.feedback for each row execute function public.feedback_alert();
