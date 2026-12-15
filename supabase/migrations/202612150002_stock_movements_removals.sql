-- Stock history: keep it after an item is deleted, keep corrections apart, and record archive / restore / permanent deletion.
-- Additive only: changes the new stock_movements table and adds NEW functions. The existing archive and deletion
-- functions used by the live app are not changed; the new *_logged functions call them and then write the history.
alter table public.stock_movements alter column furniture_id drop not null;
alter table public.stock_movements drop constraint if exists stock_movements_furniture_id_fkey;
alter table public.stock_movements add constraint stock_movements_furniture_id_fkey
  foreign key (furniture_id) references public.furniture_items(id) on delete set null;
alter table public.stock_movements add column if not exists item_code text;
alter table public.stock_movements add column if not exists item_name text;
alter table public.stock_movements add column if not exists kind text not null default 'stock';
alter table public.stock_movements drop constraint if exists stock_movements_kind_check;
alter table public.stock_movements add constraint stock_movements_kind_check check (kind in ('stock', 'correction', 'removed', 'restored'));

create or replace function public.tf_user_name(p_uid uuid) returns text
language sql stable security definer set search_path to '' as $$
  select coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), u.email) from auth.users u where u.id = p_uid
$$;
revoke all on function public.tf_user_name(uuid) from public, anon, authenticated;

-- manual stock in / out: corrections are kept apart; the item's code and name are kept with each record
create or replace function public.adjust_furniture_stock(
  p_furniture_id uuid, p_change integer, p_reason text,
  p_reference text default null, p_moved_on date default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_item public.furniture_items%rowtype; v_booked integer; v_after integer; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in is required.'; end if;
  if public.current_user_role() not in ('owner', 'manager') then raise exception 'Only the Owner or a Manager can adjust stock.'; end if;
  if p_change is null or p_change = 0 then raise exception 'Enter how many pieces to add or remove.'; end if;
  if nullif(btrim(p_reason), '') is null then raise exception 'Choose a reason.'; end if;
  select * into v_item from public.furniture_items where id = p_furniture_id for update;
  if not found then raise exception 'Furniture item not found.'; end if;
  v_after := coalesce(v_item.quantity, 0) + p_change;
  if v_after < 0 then raise exception 'Only % in stock: you cannot remove %.', coalesce(v_item.quantity, 0), -p_change; end if;
  if p_change < 0 then
    select coalesce(sum(bi.quantity), 0) into v_booked
    from public.booking_items bi join public.bookings b on b.id = bi.booking_id
    where bi.furniture_id = p_furniture_id and b.status not in ('cancelled', 'returned')
      and coalesce(b.required_until, b.end_date, current_date) >= current_date;
    if v_after < v_booked then raise exception '% pieces are booked in active projects, so stock cannot go below %.', v_booked, v_booked; end if;
  end if;
  update public.furniture_items set quantity = v_after, updated_at = now() where id = p_furniture_id;
  insert into public.stock_movements(furniture_id, item_code, item_name, kind, change, qty_before, qty_after, reason, reference, moved_on, note, created_by, created_by_name)
  values (p_furniture_id, v_item.item_code, coalesce(v_item.description, v_item.name),
          case when btrim(p_reason) ilike 'correction%' then 'correction' else 'stock' end,
          p_change, coalesce(v_item.quantity, 0), v_after, btrim(p_reason), nullif(btrim(p_reference), ''),
          coalesce(p_moved_on, current_date), nullif(btrim(p_note), ''), auth.uid(), public.tf_user_name(auth.uid()))
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'quantity', v_after, 'before', coalesce(v_item.quantity, 0));
end $$;
revoke all on function public.adjust_furniture_stock(uuid, integer, text, text, date, text) from public, anon;
grant execute on function public.adjust_furniture_stock(uuid, integer, text, text, date, text) to authenticated;

-- archive / restore + record (calls the existing function unchanged, all in one transaction)
create or replace function public.set_furniture_item_active_logged(p_furniture_id uuid, p_active boolean)
returns boolean language plpgsql security definer set search_path to '' as $$
declare v_item public.furniture_items%rowtype; v_ok boolean;
begin
  select * into v_item from public.furniture_items where id = p_furniture_id;
  v_ok := public.set_furniture_item_active(p_furniture_id, p_active);
  if found and coalesce(v_item.active, true) is distinct from p_active and coalesce(v_item.quantity, 0) > 0 then
    insert into public.stock_movements(furniture_id, item_code, item_name, kind, change, qty_before, qty_after, reason, created_by, created_by_name)
    values (p_furniture_id, v_item.item_code, coalesce(v_item.description, v_item.name),
            case when p_active then 'restored' else 'removed' end,
            case when p_active then v_item.quantity else -v_item.quantity end,
            case when p_active then 0 else v_item.quantity end,
            case when p_active then v_item.quantity else 0 end,
            case when p_active then 'Restored to catalogue' else 'Archived (removed from catalogue)' end,
            auth.uid(), public.tf_user_name(auth.uid()));
  end if;
  return v_ok;
end $$;
revoke all on function public.set_furniture_item_active_logged(uuid, boolean) from public, anon;
grant execute on function public.set_furniture_item_active_logged(uuid, boolean) to authenticated;

-- permanent deletion + record (the record is written first; if the deletion is refused, nothing is kept)
create or replace function public.confirm_furniture_deletion_logged(p_request_id uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_req public.furniture_deletion_requests%rowtype; v_item public.furniture_items%rowtype;
begin
  select * into v_req from public.furniture_deletion_requests where id = p_request_id;
  if found then
    select * into v_item from public.furniture_items where id = v_req.furniture_id;
    if found and coalesce(v_item.active, true) and coalesce(v_item.quantity, 0) > 0 then
      insert into public.stock_movements(furniture_id, item_code, item_name, kind, change, qty_before, qty_after, reason, reference, note, created_by, created_by_name)
      values (v_item.id, v_item.item_code, coalesce(v_item.description, v_item.name), 'removed', -v_item.quantity, v_item.quantity, 0,
              'Permanently deleted', 'Approved by ' || coalesce(public.tf_user_name(v_req.reviewed_by), 'Manager'), v_req.reason, auth.uid(), public.tf_user_name(auth.uid()));
    end if;
  end if;
  return public.confirm_furniture_deletion_request(p_request_id);
end $$;
revoke all on function public.confirm_furniture_deletion_logged(uuid) from public, anon;
grant execute on function public.confirm_furniture_deletion_logged(uuid) to authenticated;
