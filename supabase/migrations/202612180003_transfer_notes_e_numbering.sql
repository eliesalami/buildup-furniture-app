-- Transfer notes shown as E-1, E-2, ... (the app adds the "E-" prefix).
-- Existing notes 846 and 847 were renumbered to 1 and 2; the sequence continues from the highest number.
update public.transfer_notes set note_no = 1 where id = 'e06bd1ee-17ef-4c90-a1e8-0a605a66a84e';
update public.transfer_notes set note_no = 2 where id = '56e980cf-ff7f-469f-9fdc-422ae4f06683';
select setval('public.transfer_note_no_seq', (select coalesce(max(note_no),0) from public.transfer_notes), true);
