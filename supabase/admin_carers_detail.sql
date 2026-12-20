-- Spectrum Home Ed: admin view of the support worker directory, with open family requests and conversations.
-- Replaces admin_carers() from carers.sql. Conversations list who and when only, never message text.
create or replace function public.admin_carers() returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return json_build_object(
    'workers', (select coalesce(json_agg(r order by r.status = 'review' desc, r.updated_at desc), '[]') from (
      select w.user_id, w.first_name, w.suburb, w.state, w.status, w.flags, w.wwc_state, w.wwc_number, w.wwc_given, w.wwc_family, w.wwc_expiry, w.wwc_doc,
        w.photo_path, w.abn, w.checked_at, w.updated_at, w.created_at, u.email,
        (w.status = 'live' and w.wwc_expiry >= current_date) as is_live,
        (select count(*) from carer_threads t where t.worker_id = w.user_id) as threads
      from workers w join auth.users u on u.id = w.user_id where w.status <> 'draft' order by w.updated_at desc limit 300) r),
    'requests', (select coalesce(json_agg(r order by r.created_at desc), '[]') from (
      select q.id, q.suburb, q.postcode, q.state, q.days, q.times, q.overnight, q.kind, q.services, q.age_band, q.needs, q.note,
        q.status, q.created_at, q.expires_at, u.email as family_email,
        (select count(*) from carer_threads t where t.request_id = q.id) as replies
      from carer_requests q join auth.users u on u.id = q.family_id
      where q.status in ('open', 'review') and q.expires_at > now() order by q.created_at desc limit 200) r),
    'threads', (select coalesce(json_agg(r order by r.last_at desc), '[]') from (
      select t.id, t.worker_id, w.first_name as worker_name, wu.email as worker_email, fu.email as family_email, t.family_name,
        t.request_id, t.created_at, t.last_at, t.blocked_by is not null as closed,
        (select count(*) from carer_messages m where m.thread_id = t.id) as messages
      from carer_threads t left join workers w on w.user_id = t.worker_id
        join auth.users wu on wu.id = t.worker_id join auth.users fu on fu.id = t.family_id
      order by t.last_at desc limit 200) r),
    'reports', (select coalesce(json_agg(r order by r.created_at desc), '[]') from (
      select c.id, c.reason, c.details, c.status, c.created_at, c.worker_id, c.thread_id, c.request_id, ru.email as reporter_email,
        (select first_name from workers where user_id = coalesce(c.worker_id, (select t.worker_id from carer_threads t where t.id = c.thread_id))) as worker_name
      from carer_reports c join auth.users ru on ru.id = c.reporter_id order by c.created_at desc limit 200) r),
    'counts', json_build_object('live', (select count(*) from workers where status = 'live' and wwc_expiry >= current_date),
      'review', (select count(*) from workers where status = 'review'), 'requests', (select count(*) from carer_requests where status = 'open' and expires_at > now()),
      'threads', (select count(*) from carer_threads)));
end $$;
revoke all on function public.admin_carers() from public, anon;
grant execute on function public.admin_carers() to authenticated;
