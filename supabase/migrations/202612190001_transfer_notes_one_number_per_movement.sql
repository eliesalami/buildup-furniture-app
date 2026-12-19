-- Each stock movement can be in only one Material Transfer Note, so it always prints with the same number.
create or replace function public.transfer_notes_no_overlap()
returns trigger language plpgsql set search_path = public as $$
declare existing integer;
begin
  select t.note_no into existing from public.transfer_notes t
   where t.id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
     and t.source_ids && new.source_ids
   order by t.note_no limit 1;
  if existing is not null then
    raise exception 'These lines already have Material Transfer Note E-%. Open that note to print it again.', existing
      using errcode = 'unique_violation';
  end if;
  return new;
end $$;
revoke execute on function public.transfer_notes_no_overlap() from public, anon;
drop trigger if exists transfer_notes_no_overlap on public.transfer_notes;
create trigger transfer_notes_no_overlap before insert or update of source_ids on public.transfer_notes
for each row execute function public.transfer_notes_no_overlap();
