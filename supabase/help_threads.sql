-- Spectrum Home Ed: help inbox shows every reply sent for each message (from the admin_emails log) and the support helper's note.
create or replace function public.admin_feedback() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return (select coalesce(json_agg(r order by r.created_at desc), '[]') from (
    select f.id, f.created_at, f.rating, f.comment, f.quote_ok, f.quote_name, f.kind, f.page, f.device, f.reply_ok, f.shots, f.status, f.replied_at, f.reply_text, f.helper_note, u.email,
      case when u.raw_user_meta_data->>'account_type' = 'pro' then 'pro' else 'family' end as type,
      (select coalesce(json_agg(json_build_object('sent_at', e.sent_at, 'sent_by', e.sent_by, 'subject', e.subject, 'body', e.body) order by e.sent_at), '[]')
         from admin_emails e where e.feedback_id = f.id) as replies
    from feedback f join auth.users u on u.id = f.user_id order by f.created_at desc limit 300) r);
end $$;
revoke all on function public.admin_feedback() from public, anon;
grant execute on function public.admin_feedback() to authenticated;
