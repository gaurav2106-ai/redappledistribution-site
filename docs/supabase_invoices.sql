-- Run once in the Supabase SQL editor (project qdqioorsppkinjjyvata).
-- Private storage bucket for PDF invoices. Admins upload and manage them; a retailer can only read files in their own folder.
-- File path convention: <retailer user id>/<quote id>-<timestamp>.pdf
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invoices', 'invoices', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 10485760, allowed_mime_types = array['application/pdf'];

drop policy if exists "invoices admin all" on storage.objects;
create policy "invoices admin all" on storage.objects for all to authenticated
  using (bucket_id = 'invoices' and public.is_admin())
  with check (bucket_id = 'invoices' and public.is_admin());

drop policy if exists "invoices owner read" on storage.objects;
create policy "invoices owner read" on storage.objects for select to authenticated
  using (bucket_id = 'invoices' and (storage.foldername(name))[1] = auth.uid()::text);
