-- Share links for one furniture item (read-only page for people without a login).
create table if not exists public.item_shares (
  token text primary key,
  furniture_id uuid not null references public.furniture_items(id) on delete cascade,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
alter table public.item_shares enable row level security;
revoke all on public.item_shares from anon, authenticated;

create or replace function public.create_item_share(p_furniture_id uuid)
returns table(token text, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare t text; e timestamptz;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if not exists (select 1 from furniture_items f where f.id = p_furniture_id and f.active) then
    raise exception 'Item not found.'; end if;
  select s.token, s.expires_at into t, e from item_shares s
   where s.furniture_id = p_furniture_id and s.expires_at > now() + interval '7 days'
   order by s.expires_at desc limit 1;
  if t is null then
    t := replace(gen_random_uuid()::text, '-', '') || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    insert into item_shares(token, furniture_id) values (t, p_furniture_id) returning item_shares.expires_at into e;
  end if;
  return query select t, e;
end $$;

create or replace function public.get_shared_item(p_token text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'item_code', f.item_code,
    'name', coalesce(nullif(f.description, ''), f.name),
    'category', c.name,
    'dimension', f.dimension,
    'quantity', f.quantity,
    'unit', f.unit,
    'expires_at', s.expires_at,
    'photos', coalesce((select json_agg(i.storage_path order by i.display_order, i.created_at)
                         from furniture_images i where i.furniture_id = f.id), '[]'::json))
  from item_shares s
  join furniture_items f on f.id = s.furniture_id and f.active
  left join categories c on c.id = f.category_id
  where s.token = p_token and s.expires_at > now()
$$;

revoke all on function public.create_item_share(uuid) from public, anon;
grant execute on function public.create_item_share(uuid) to authenticated;
revoke all on function public.get_shared_item(text) from public;
grant execute on function public.get_shared_item(text) to anon, authenticated;
