-- Item codes (BU0001…) must be unique, ignoring upper/lower case and spaces.
create unique index if not exists furniture_items_item_code_unique on public.furniture_items (upper(btrim(item_code))) where item_code is not null and btrim(item_code) <> '';
