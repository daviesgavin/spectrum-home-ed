-- Spectrum Home Ed: difficulty control for plans.
-- challenge: the parent's setting for the next plans, -2 (much easier) to 2 (much harder), 0 = just right.
-- auto_adjust: let plans step up or ease off in each learning area from how recent lessons went.
alter table public.children add column if not exists challenge smallint not null default 0 check (challenge between -2 and 2);
alter table public.children add column if not exists auto_adjust boolean not null default true;
