-- Material Transfer Notes: printable records of stock out / transfers / archives / deletions.
create sequence if not exists public.transfer_note_no_seq start with 846 minvalue 1;
create table if not exists public.transfer_notes (
  id uuid primary key default gen_random_uuid(),
  note_no integer not null unique default nextval('public.transfer_note_no_seq'),
  note_date date not null default current_date,
  to_text text not null default '', from_text text not null default '', location text not null default '',
  reason text not null default '', ordered_by text not null default '',
  prepared_by text not null default '', prepared_title text not null default '',
  approved_by text not null default '', approved_title text not null default '',
  lines jsonb not null default '[]'::jsonb, source_ids text[] not null default '{}',
  created_by uuid default auth.uid(), created_by_name text, created_at timestamptz not null default now()
);
alter sequence public.transfer_note_no_seq owned by public.transfer_notes.note_no;
create index if not exists transfer_notes_source_ids_idx on public.transfer_notes using gin (source_ids);
alter table public.transfer_notes enable row level security;
create policy transfer_notes_read on public.transfer_notes for select to authenticated using (public.current_user_role() in ('owner','manager'));
create policy transfer_notes_insert on public.transfer_notes for insert to authenticated with check (public.current_user_role() in ('owner','manager'));
create policy transfer_notes_update on public.transfer_notes for update to authenticated using (public.current_user_role() in ('owner','manager')) with check (public.current_user_role() in ('owner','manager'));
grant select, insert, update on public.transfer_notes to authenticated;
grant usage on sequence public.transfer_note_no_seq to authenticated;
revoke all on public.transfer_notes from anon;
