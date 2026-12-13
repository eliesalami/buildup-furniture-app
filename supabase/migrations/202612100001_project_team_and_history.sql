-- Project team sharing (View / Edit) + change history.
-- Additive only: nothing changes for anyone until a team member is added.

-- 1. Team list per project
create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  access     text not null check (access in ('view','edit')),
  added_by   uuid default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index if not exists project_members_user_idx on public.project_members(user_id);
alter table public.project_members enable row level security;

-- 2. One place that answers "what can the signed-in user do on this project?"
--    'manage' = Owner, Manager or the PM who created it; 'edit' / 'view' = team member; null = no access.
create or replace function public.project_access(p_project_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when (select auth.uid()) is null then null
    when public.current_user_role() in ('owner','manager') then 'manage'
    when exists (select 1 from public.projects p where p.id = p_project_id and p.created_by = (select auth.uid())) then 'manage'
    else (select m.access from public.project_members m where m.project_id = p_project_id and m.user_id = (select auth.uid()))
  end
$$;
revoke all on function public.project_access(uuid) from public, anon;
grant execute on function public.project_access(uuid) to authenticated;

-- Same answer for a photo folder name (photos are stored under <project id>/...); not a project id = no access
create or replace function public.project_access_folder(p_folder text)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  return public.project_access(p_folder::uuid);
exception when others then
  return null;
end $$;
revoke all on function public.project_access_folder(text) from public, anon;
grant execute on function public.project_access_folder(text) to authenticated;

-- 3. Extra read/write rules for team members (existing rules stay as they are)
create policy "Team view shared projects" on public.projects for select to authenticated
  using (public.project_access(id) is not null);
create policy "Team edit shared projects" on public.projects for update to authenticated
  using (public.project_access(id) in ('manage','edit'))
  with check (public.project_access(id) in ('manage','edit'));

create policy "Team view shared bookings" on public.bookings for select to authenticated
  using (public.project_access(project_id) is not null);
create policy "Team view shared booking items" on public.booking_items for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_items.booking_id and public.project_access(b.project_id) is not null));

create policy "Team view shared extra items" on public.project_extra_items for select to authenticated
  using (public.project_access(project_id) is not null);
create policy "Team edit shared extra items" on public.project_extra_items for all to authenticated
  using (public.project_access(project_id) in ('manage','edit'))
  with check (public.project_access(project_id) in ('manage','edit'));

create policy "Team view shared delivery list versions" on public.project_delivery_list_versions for select to authenticated
  using (public.project_access(project_id) is not null);

create policy "Team view shared extra photos" on storage.objects for select to authenticated
  using (bucket_id = 'project-extra-photos' and public.project_access_folder((storage.foldername(name))[1]) is not null);
create policy "Team add shared extra photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'project-extra-photos' and public.project_access_folder((storage.foldername(name))[1]) in ('manage','edit'));
create policy "Team delete shared extra photos" on storage.objects for delete to authenticated
  using (bucket_id = 'project-extra-photos' and public.project_access_folder((storage.foldername(name))[1]) in ('manage','edit'));

create policy "Team list visible to project members" on public.project_members for select to authenticated
  using (user_id = (select auth.uid()) or public.project_access(project_id) is not null);
create policy "Creator, Owner, Manager manage team" on public.project_members for all to authenticated
  using (public.project_access(project_id) = 'manage')
  with check (public.project_access(project_id) = 'manage');

-- 4. Edit members cannot take over a project or cancel it: owner/creator fields stay protected
create or replace function public.protect_project_owner_fields()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or public.current_user_role() in ('owner','manager') then return new; end if;
  if new.created_by is distinct from old.created_by then
    raise exception 'The project creator cannot be changed.';
  end if;
  if new.status is distinct from old.status and coalesce(public.project_access(old.id), '') <> 'manage' then
    raise exception 'Only the project creator, Owner or Manager can change the project status.';
  end if;
  return new;
end $$;
drop trigger if exists protect_project_owner_fields on public.projects;
create trigger protect_project_owner_fields before update on public.projects
  for each row execute function public.protect_project_owner_fields();

-- 5. Let Edit members use the booking and delivery-list functions (same checks, team members added)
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
  d := pg_temp.swap1(d, 'and p.created_by = v_user_id', 'and public.project_access(p.id) in (''manage'',''edit'')', 'save_furniture_booking');
  d := pg_temp.swap1(d, 'and v_existing_booking.created_by <> v_user_id then',
                        'and v_existing_booking.created_by <> v_user_id and coalesce(public.project_access(p_project_id), '''') not in (''manage'',''edit'') then', 'save_furniture_booking');
  execute d;

  d := pg_get_functiondef('public.cancel_furniture_booking(uuid)'::regprocedure);
  d := pg_temp.swap1(d, 'if v_booking.created_by <> v_user_id', 'if false /*tf-team*/', 'cancel_furniture_booking');
  d := pg_temp.swap1(d, 'and p.created_by = v_user_id', 'and public.project_access(p.id) in (''manage'',''edit'')', 'cancel_furniture_booking');
  execute d;

  d := pg_get_functiondef('public.update_furniture_booking_lines(uuid,jsonb)'::regprocedure);
  d := pg_temp.swap1(d, 'v_booking.created_by <> v_user_id', 'false /*tf-team*/', 'update_furniture_booking_lines');
  d := pg_temp.swap1(d, 'and p.created_by = v_user_id', 'and public.project_access(p.id) in (''manage'',''edit'')', 'update_furniture_booking_lines');
  execute d;

  d := pg_get_functiondef('public.reserve_project_delivery_list_version(uuid,jsonb)'::regprocedure);
  d := pg_temp.swap1(d, 'v_project.created_by = auth.uid()', 'public.project_access(p_project_id) in (''manage'',''edit'')', 'reserve_project_delivery_list_version');
  execute d;

  d := pg_get_functiondef('public.complete_project_delivery_list_version(uuid,jsonb)'::regprocedure);
  d := pg_temp.swap1(d, 'v.created_by = auth.uid()', 'v.created_by = auth.uid() or public.project_access(v.project_id) in (''manage'',''edit'')', 'complete_project_delivery_list_version');
  execute d;
end $$;

-- 6. Audit the new tables too (same logger the app already uses)
drop trigger if exists audit_project_extra_items on public.project_extra_items;
create trigger audit_project_extra_items after insert or update or delete on public.project_extra_items
  for each row execute function public.capture_app_activity();
drop trigger if exists audit_project_members on public.project_members;
create trigger audit_project_members after insert or update or delete on public.project_members
  for each row execute function public.capture_app_activity();

-- 7. Helpers for the screens
-- People who can be added to a team (name + role only)
create or replace function public.list_team_candidates()
returns table(id uuid, name text, role text)
language sql stable security definer set search_path = '' as $$
  select p.id, coalesce(nullif(p.full_name, ''), u.email::text), p.role
  from public.profiles p join auth.users u on u.id = p.id
  where public.current_user_role() in ('owner','manager','project_manager')
    and (u.banned_until is null or u.banned_until < now())
  order by 2
$$;

-- The team of one project, with names
create or replace function public.project_team(p_project_id uuid)
returns table(user_id uuid, name text, role text, access text, added_by_name text, added_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.user_id, coalesce(nullif(p.full_name, ''), u.email::text), p.role, m.access,
         coalesce(nullif(a.full_name, ''), au.email::text), m.created_at
  from public.project_members m
  join public.profiles p on p.id = m.user_id join auth.users u on u.id = m.user_id
  left join public.profiles a on a.id = m.added_by left join auth.users au on au.id = m.added_by
  where m.project_id = p_project_id and public.project_access(p_project_id) is not null
  order by m.created_at
$$;

-- Who changed what on a project, newest first
create or replace function public.project_change_history(p_project_id uuid, p_limit integer default 50)
returns table(changed_at timestamptz, changed_by text, kind text, reference text, items jsonb, details jsonb)
language sql stable security definer set search_path = '' as $$
  with ok as (select public.project_access(p_project_id) is not null as allowed),
  ev as (
    select v.created_at as changed_at, v.created_by as user_id, 'list'::text as kind,
           v.delivery_list_reference as reference, v.snapshot->'items' as items, null::jsonb as details
    from public.project_delivery_list_versions v where v.project_id = p_project_id
    union all
    select l.created_at, l.user_id,
      case
        when l.action = 'CREATE' then 'project_created'
        when (l.details->'before'->'project_details'->'areas') is distinct from (l.details->'after'->'project_details'->'areas') then 'areas'
        when (l.details->'before'->>'status') is distinct from (l.details->'after'->>'status') then 'status'
        when (l.details->'before'->'project_details') is distinct from (l.details->'after'->'project_details')
          or (l.details->'before'->>'project_name') is distinct from (l.details->'after'->>'project_name')
          or (l.details->'before'->>'client_name') is distinct from (l.details->'after'->>'client_name')
          or (l.details->'before'->>'start_date') is distinct from (l.details->'after'->>'start_date')
          or (l.details->'before'->>'end_date') is distinct from (l.details->'after'->>'end_date') then 'info'
        else null end,
      null, null,
      jsonb_build_object('status', l.details->'after'->>'status')
    from public.activity_log l where l.record_type = 'projects' and l.record_id = p_project_id
    union all
    select l.created_at, l.user_id, 'general_items', null, null,
      jsonb_build_object('action', l.action, 'name', coalesce(l.details->'after'->>'name', l.details->'before'->>'name'),
                         'qty_before', l.details->'before'->>'qty', 'qty_after', l.details->'after'->>'qty')
    from public.activity_log l
    where l.record_type = 'project_extra_items'
      and coalesce(l.details->'after'->>'project_id', l.details->'before'->>'project_id') = p_project_id::text
    union all
    select l.created_at, l.user_id, 'team', null, null,
      jsonb_build_object('action', l.action, 'access', coalesce(l.details->'after'->>'access', l.details->'before'->>'access'),
                         'member', coalesce(nullif(mp.full_name, ''), mu.email::text))
    from public.activity_log l
    left join public.profiles mp on mp.id = coalesce(l.details->'after'->>'user_id', l.details->'before'->>'user_id')::uuid
    left join auth.users mu on mu.id = mp.id
    where l.record_type = 'project_members'
      and coalesce(l.details->'after'->>'project_id', l.details->'before'->>'project_id') = p_project_id::text
  )
  select ev.changed_at, coalesce(nullif(p.full_name, ''), u.email::text, 'System'), ev.kind, ev.reference, ev.items, ev.details
  from ev left join public.profiles p on p.id = ev.user_id left join auth.users u on u.id = ev.user_id
  where (select allowed from ok) and ev.kind is not null
  order by ev.changed_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 200))
$$;

revoke all on function public.list_team_candidates() from public, anon;
revoke all on function public.project_team(uuid) from public, anon;
revoke all on function public.project_change_history(uuid, integer) from public, anon;
grant execute on function public.list_team_candidates() to authenticated;
grant execute on function public.project_team(uuid) to authenticated;
grant execute on function public.project_change_history(uuid, integer) to authenticated;
