-- UNDO for 202612100001_project_team_and_history.sql
-- Puts the five booking / delivery-list functions back to "creator only" and removes the team feature.

create function pg_temp.swap1(d text, a text, b text, what text) returns text language plpgsql as $$
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then
    raise exception 'Expected exactly one "%" in %', a, what;
  end if;
  return replace(d, a, b);
end $$;

do $$
declare d text;
begin
  d := pg_get_functiondef('public.save_furniture_booking(uuid,date,date,jsonb,uuid,text,text,text)'::regprocedure);
  d := pg_temp.swap1(d, 'and public.project_access(p.id) in (''manage'',''edit'')', 'and p.created_by = v_user_id', 'save');
  d := pg_temp.swap1(d, 'and v_existing_booking.created_by <> v_user_id and coalesce(public.project_access(p_project_id), '''') not in (''manage'',''edit'') then',
                        'and v_existing_booking.created_by <> v_user_id then', 'save');
  execute d;

  d := pg_get_functiondef('public.cancel_furniture_booking(uuid)'::regprocedure);
  d := pg_temp.swap1(d, 'if false /*tf-team*/', 'if v_booking.created_by <> v_user_id', 'cancel');
  d := pg_temp.swap1(d, 'and public.project_access(p.id) in (''manage'',''edit'')', 'and p.created_by = v_user_id', 'cancel');
  execute d;

  d := pg_get_functiondef('public.update_furniture_booking_lines(uuid,jsonb)'::regprocedure);
  d := pg_temp.swap1(d, 'false /*tf-team*/', 'v_booking.created_by <> v_user_id', 'update');
  d := pg_temp.swap1(d, 'and public.project_access(p.id) in (''manage'',''edit'')', 'and p.created_by = v_user_id', 'update');
  execute d;

  d := pg_get_functiondef('public.reserve_project_delivery_list_version(uuid,jsonb)'::regprocedure);
  d := pg_temp.swap1(d, 'public.project_access(p_project_id) in (''manage'',''edit'')', 'v_project.created_by = auth.uid()', 'reserve');
  execute d;

  d := pg_get_functiondef('public.complete_project_delivery_list_version(uuid,jsonb)'::regprocedure);
  d := pg_temp.swap1(d, 'v.created_by = auth.uid() or public.project_access(v.project_id) in (''manage'',''edit'')', 'v.created_by = auth.uid()', 'complete');
  execute d;
end $$;

drop trigger if exists protect_project_owner_fields on public.projects;
drop function if exists public.protect_project_owner_fields();
drop trigger if exists audit_project_extra_items on public.project_extra_items;
drop trigger if exists audit_project_members on public.project_members;

drop policy if exists "Team view shared projects" on public.projects;
drop policy if exists "Team edit shared projects" on public.projects;
drop policy if exists "Team view shared bookings" on public.bookings;
drop policy if exists "Team view shared booking items" on public.booking_items;
drop policy if exists "Team view shared extra items" on public.project_extra_items;
drop policy if exists "Team edit shared extra items" on public.project_extra_items;
drop policy if exists "Team view shared delivery list versions" on public.project_delivery_list_versions;
drop policy if exists "Team view shared extra photos" on storage.objects;
drop policy if exists "Team add shared extra photos" on storage.objects;
drop policy if exists "Team delete shared extra photos" on storage.objects;

drop function if exists public.project_change_history(uuid, integer);
drop function if exists public.project_team(uuid);
drop function if exists public.list_team_candidates();
drop table if exists public.project_members;
drop function if exists public.project_access_folder(text);
drop function if exists public.project_access(uuid);
