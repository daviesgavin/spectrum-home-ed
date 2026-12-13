-- Spectrum Home Ed: reminder emails, sent once a day at 4pm Perth by the "reminders" edge function
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table if not exists public.email_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, key)
);
alter table public.email_log enable row level security;   -- no policies: only the edge function (service role) uses it
grant all on public.email_log to service_role;

-- A random token the cron job sends, so only it can start the daily run
insert into public.app_settings (key, value) values ('cron_token', to_jsonb(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')))
on conflict (key) do nothing;

select cron.schedule('she-reminders', '0 8 * * *', $cron$
  select net.http_post(
    url := 'https://tisidhzgcntvsybzwhog.supabase.co/functions/v1/reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select value #>> '{}' from public.app_settings where key = 'cron_token')),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$cron$);
