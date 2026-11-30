alter table public.projects
  add column if not exists latest_delivery_list_reference text,
  add column if not exists latest_delivery_list_version integer;

create or replace function public.reserve_project_delivery_list_version(p_project_id uuid, p_snapshot jsonb)
returns table(version_id uuid, project_reference text, delivery_list_reference text, version_number integer)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
 v_project public.projects%rowtype;
 v_year integer;
 v_number integer;
 v_version integer;
 v_project_ref text;
 v_delivery_ref text;
 v_version_id uuid;
 v_latest public.project_delivery_list_versions%rowtype;
 v_snapshot jsonb;
 v_content_hash text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into v_project from public.projects where id = p_project_id for update;
 if not found then raise exception 'Project not found'; end if;
 if not (public.current_user_role() = any (array['owner','manager']) or v_project.created_by = auth.uid()) then
   raise exception 'You are not allowed to confirm this project';
 end if;
 v_year := extract(year from coalesce(v_project.created_at, now()))::integer;
 v_project_ref := v_project.delivery_reference;
 if v_project_ref is null or btrim(v_project_ref) = '' then
   insert into public.project_reference_counters(reference_year,last_number)
   values (v_year,1001)
   on conflict (reference_year) do update
     set last_number = public.project_reference_counters.last_number + 1
   returning last_number into v_number;
   v_project_ref := 'BU-' || v_year::text || '-D-' || v_number::text;
 end if;
 v_snapshot := jsonb_set(coalesce(p_snapshot, '{}'::jsonb), '{project,project_reference}', to_jsonb(v_project_ref), true);
 v_content_hash := md5(coalesce(v_snapshot->'items','[]'::jsonb)::text);
 select * into v_latest from public.project_delivery_list_versions v where v.project_id = p_project_id order by v.version_number desc limit 1;
 if found and v_latest.content_hash = v_content_hash and v_latest.status in ('confirmed','reserved','exported') then
   update public.projects set delivery_reference=v_project_ref, latest_delivery_list_reference=v_latest.delivery_list_reference, latest_delivery_list_version=v_latest.version_number where id=p_project_id;
   return query select v_latest.id,v_project_ref,v_latest.delivery_list_reference,v_latest.version_number;
   return;
 end if;
 select coalesce(max(v.version_number),0)+1 into v_version from public.project_delivery_list_versions v where v.project_id=p_project_id;
 v_version_id := gen_random_uuid();
 v_delivery_ref := v_project_ref || '-L' || lpad(v_version::text,3,'0');
 insert into public.project_delivery_list_versions(id,project_id,project_reference,version_number,delivery_list_reference,created_by,status,snapshot,content_hash)
 values(v_version_id,p_project_id,v_project_ref,v_version,v_delivery_ref,auth.uid(),'confirmed',v_snapshot,v_content_hash);
 update public.projects set delivery_reference=v_project_ref, latest_delivery_list_reference=v_delivery_ref, latest_delivery_list_version=v_version where id=p_project_id;
 return query select v_version_id,v_project_ref,v_delivery_ref,v_version;
end;
$$;
