-- Security tidy-up: these SECURITY DEFINER functions should not be callable without signing in.
-- Three are trigger functions (triggers still fire normally); two already refuse anonymous callers.
revoke execute on function public.assign_project_delivery_reference() from anon, public;
revoke execute on function public.prevent_manager_furniture_archive() from anon, public;
revoke execute on function public.protect_project_owner_fields() from anon, public;
revoke execute on function public.reserve_project_delivery_list_version(uuid, jsonb) from anon, public;
revoke execute on function public.complete_project_delivery_list_version(uuid, jsonb) from anon, public;
grant execute on function public.reserve_project_delivery_list_version(uuid, jsonb) to authenticated;
grant execute on function public.complete_project_delivery_list_version(uuid, jsonb) to authenticated;
