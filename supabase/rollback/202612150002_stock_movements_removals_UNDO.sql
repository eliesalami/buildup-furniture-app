-- Undo 202612150002 (the existing archive / deletion functions were never changed).
drop function if exists public.confirm_furniture_deletion_logged(uuid);
drop function if exists public.set_furniture_item_active_logged(uuid, boolean);
drop function if exists public.tf_user_name(uuid);
