drop function if exists public.adjust_furniture_stock_wh(uuid, integer, text, text, date, text, text);
drop function if exists public.transfer_furniture_stock(uuid, integer, text, date, text);
drop table if exists public.warehouse_transfers;
alter table public.stock_movements drop column if exists warehouse;
drop trigger if exists tf_clamp_uaq on public.furniture_items;
drop function if exists public.tf_clamp_uaq();
alter table public.furniture_items drop column if exists uaq_quantity;
