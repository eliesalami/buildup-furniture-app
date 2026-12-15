-- Undo the stock in / stock out feature (removes the history too).
drop function if exists public.adjust_furniture_stock(uuid, integer, text, text, date, text);
drop table if exists public.stock_movements;
