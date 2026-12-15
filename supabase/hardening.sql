-- Tidy-up: signed-out visitors don't need to call these helper and trigger functions.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prosecdef and p.proname in ('enforce_child_limit','check_plan_child','check_tool_child','check_goal_target','check_goal_trial','owns_child','can_view_child','can_view_plan','can_view_child_folder','owns_child_folder','check_invite','check_share_limit')
  loop execute format('grant execute on function %s to authenticated, service_role', f.sig); execute format('revoke execute on function %s from public, anon', f.sig); end loop; end $$;
select string_agg(p.proname, ', ') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef and has_function_privilege('anon',p.oid,'execute');
