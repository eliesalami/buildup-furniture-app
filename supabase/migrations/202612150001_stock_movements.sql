-- Stock in / stock out for furniture items, with a full history (who, when, how many, why, reference).
-- Additive only: a new table and a new function. Nothing existing is changed.
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  furniture_id uuid not null references public.furniture_items(id) on delete cascade,
  change integer not null check (change <> 0),
  qty_before integer not null,
  qty_after integer not null check (qty_after >= 0),
  reason text not null,
  reference text,
  moved_on date not null default current_date,
  note text,
  created_by uuid default auth.uid(),
  created_by_name text,
  created_at timestamptz not null default now()
);
create index if not exists stock_movements_furniture_idx on public.stock_movements(furniture_id, created_at desc);
create index if not exists stock_movements_created_idx on public.stock_movements(created_at desc);
alter table public.stock_movements enable row level security;
drop policy if exists stock_movements_read on public.stock_movements;
create policy stock_movements_read on public.stock_movements for select to authenticated
  using (public.current_user_role() in ('owner', 'manager'));
-- no insert/update/delete policies: rows are only written by adjust_furniture_stock()

create or replace function public.adjust_furniture_stock(
  p_furniture_id uuid, p_change integer, p_reason text,
  p_reference text default null, p_moved_on date default null, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_item public.furniture_items%rowtype;
  v_booked integer;
  v_after integer;
  v_name text;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in is required.'; end if;
  if public.current_user_role() not in ('owner', 'manager') then
    raise exception 'Only the Owner or a Manager can adjust stock.';
  end if;
  if p_change is null or p_change = 0 then raise exception 'Enter how many pieces to add or remove.'; end if;
  if nullif(btrim(p_reason), '') is null then raise exception 'Choose a reason.'; end if;

  select * into v_item from public.furniture_items where id = p_furniture_id for update;
  if not found then raise exception 'Furniture item not found.'; end if;

  v_after := coalesce(v_item.quantity, 0) + p_change;
  if v_after < 0 then
    raise exception 'Only % in stock: you cannot remove %.', coalesce(v_item.quantity, 0), -p_change;
  end if;
  if p_change < 0 then
    -- never go below what is booked in projects that are still running or coming
    select coalesce(sum(bi.quantity), 0) into v_booked
    from public.booking_items bi join public.bookings b on b.id = bi.booking_id
    where bi.furniture_id = p_furniture_id
      and b.status not in ('cancelled', 'returned')
      and coalesce(b.required_until, b.end_date, current_date) >= current_date;
    if v_after < v_booked then
      raise exception '% pieces are booked in active projects, so stock cannot go below %.', v_booked, v_booked;
    end if;
  end if;

  select coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), u.email) into v_name from auth.users u where u.id = auth.uid();

  update public.furniture_items set quantity = v_after, updated_at = now() where id = p_furniture_id;
  insert into public.stock_movements(furniture_id, change, qty_before, qty_after, reason, reference, moved_on, note, created_by, created_by_name)
  values (p_furniture_id, p_change, coalesce(v_item.quantity, 0), v_after, btrim(p_reason), nullif(btrim(p_reference), ''),
          coalesce(p_moved_on, current_date), nullif(btrim(p_note), ''), auth.uid(), v_name)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'quantity', v_after, 'before', coalesce(v_item.quantity, 0));
end;
$$;
revoke all on function public.adjust_furniture_stock(uuid, integer, text, text, date, text) from public, anon;
grant execute on function public.adjust_furniture_stock(uuid, integer, text, text, date, text) to authenticated;
