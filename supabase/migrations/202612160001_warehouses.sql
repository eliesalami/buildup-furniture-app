-- Two warehouses: Dubai (main, default) and Umm Al Quwain.
-- Each item keeps its total in quantity; uaq_quantity is how many of those pieces are in UAQ. Dubai = quantity - uaq_quantity.
alter table public.furniture_items add column if not exists uaq_quantity integer not null default 0;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'furniture_items_uaq_quantity_check') then
    alter table public.furniture_items add constraint furniture_items_uaq_quantity_check check (uaq_quantity >= 0);
  end if;
end $$;

create or replace function public.tf_clamp_uaq() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.uaq_quantity is null or new.uaq_quantity < 0 then new.uaq_quantity := 0; end if;
  if new.uaq_quantity > coalesce(new.quantity, 0) then new.uaq_quantity := greatest(coalesce(new.quantity, 0), 0); end if;
  return new;
end $$;
drop trigger if exists tf_clamp_uaq on public.furniture_items;
create trigger tf_clamp_uaq before insert or update of quantity, uaq_quantity on public.furniture_items
  for each row execute function public.tf_clamp_uaq();

alter table public.stock_movements add column if not exists warehouse text;

create table if not exists public.warehouse_transfers (
  id uuid primary key default gen_random_uuid(),
  furniture_id uuid references public.furniture_items(id) on delete set null,
  item_code text, item_name text,
  qty integer not null check (qty > 0),
  from_wh text not null check (from_wh in ('dubai', 'uaq')),
  to_wh text not null check (to_wh in ('dubai', 'uaq') and to_wh <> from_wh),
  moved_on date not null default current_date,
  note text,
  created_by uuid default auth.uid(), created_by_name text,
  created_at timestamptz not null default now()
);
alter table public.warehouse_transfers enable row level security;
drop policy if exists warehouse_transfers_read on public.warehouse_transfers;
create policy warehouse_transfers_read on public.warehouse_transfers for select to authenticated
  using (public.current_user_role() in ('owner', 'manager'));
revoke insert, update, delete on public.warehouse_transfers from anon, authenticated;

create or replace function public.transfer_furniture_stock(p_furniture_id uuid, p_qty integer, p_to text, p_moved_on date default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.furniture_items%rowtype; v_uaq integer; v_dubai integer; v_from text;
begin
  if auth.uid() is null then raise exception 'Sign in is required.'; end if;
  if public.current_user_role() not in ('owner', 'manager') then raise exception 'Only the Owner or a Manager can move stock between warehouses.'; end if;
  if p_to not in ('dubai', 'uaq') then raise exception 'Choose the warehouse to move to.'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'Enter how many pieces to move.'; end if;
  select * into v from public.furniture_items where id = p_furniture_id for update;
  if not found then raise exception 'Furniture item not found.'; end if;
  v_uaq := coalesce(v.uaq_quantity, 0); v_dubai := coalesce(v.quantity, 0) - v_uaq;
  v_from := case when p_to = 'uaq' then 'dubai' else 'uaq' end;
  if p_to = 'uaq' and p_qty > v_dubai then raise exception 'Only % in Dubai: you cannot move %.', v_dubai, p_qty; end if;
  if p_to = 'dubai' and p_qty > v_uaq then raise exception 'Only % in Umm Al Quwain: you cannot move %.', v_uaq, p_qty; end if;
  v_uaq := v_uaq + case when p_to = 'uaq' then p_qty else -p_qty end;
  update public.furniture_items set uaq_quantity = v_uaq, updated_at = now() where id = p_furniture_id;
  insert into public.warehouse_transfers(furniture_id, item_code, item_name, qty, from_wh, to_wh, moved_on, note, created_by, created_by_name)
  values (p_furniture_id, v.item_code, coalesce(v.description, v.name), p_qty, v_from, p_to, coalesce(p_moved_on, current_date),
          nullif(btrim(p_note), ''), auth.uid(), public.tf_user_name(auth.uid()));
  return jsonb_build_object('uaq', v_uaq, 'dubai', coalesce(v.quantity, 0) - v_uaq);
end $$;

-- Stock in / out for a chosen warehouse (the existing adjust_furniture_stock stays as it is).
create or replace function public.adjust_furniture_stock_wh(p_furniture_id uuid, p_change integer, p_reason text, p_reference text default null,
  p_moved_on date default null, p_note text default null, p_warehouse text default 'dubai')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.furniture_items%rowtype; v_uaq integer; r jsonb;
begin
  if coalesce(p_warehouse, 'dubai') not in ('dubai', 'uaq') then raise exception 'Choose a warehouse.'; end if;
  select * into v from public.furniture_items where id = p_furniture_id for update;
  if not found then raise exception 'Furniture item not found.'; end if;
  v_uaq := coalesce(v.uaq_quantity, 0);
  if p_change < 0 and p_warehouse = 'uaq' and -p_change > v_uaq then raise exception 'Only % in Umm Al Quwain: you cannot remove %.', v_uaq, -p_change; end if;
  if p_change < 0 and coalesce(p_warehouse, 'dubai') = 'dubai' and -p_change > coalesce(v.quantity, 0) - v_uaq then
    raise exception 'Only % in Dubai: you cannot remove %.', coalesce(v.quantity, 0) - v_uaq, -p_change; end if;
  r := public.adjust_furniture_stock(p_furniture_id, p_change, p_reason, p_reference, p_moved_on, p_note);
  if p_warehouse = 'uaq' then update public.furniture_items set uaq_quantity = v_uaq + p_change where id = p_furniture_id; end if;
  update public.stock_movements set warehouse = coalesce(p_warehouse, 'dubai') where id = (r->>'id')::uuid;
  return r || jsonb_build_object('warehouse', coalesce(p_warehouse, 'dubai'));
end $$;

revoke all on function public.transfer_furniture_stock(uuid, integer, text, date, text) from public, anon;
grant execute on function public.transfer_furniture_stock(uuid, integer, text, date, text) to authenticated;
revoke all on function public.adjust_furniture_stock_wh(uuid, integer, text, text, date, text, text) from public, anon;
grant execute on function public.adjust_furniture_stock_wh(uuid, integer, text, text, date, text, text) to authenticated;
