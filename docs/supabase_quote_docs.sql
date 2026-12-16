-- Run once in the Supabase SQL editor (project qdqioorsppkinjjyvata). Safe to repeat.
-- Private storage bucket for proof of payment (cheque photo or PDF) and proof of delivery photos on quotes.
-- Only staff (admins and agents) can upload, view and delete. Retailers have no access.
-- File path convention: <quote id>/pay-<timestamp>-<id>.<ext> or <quote id>/del-<timestamp>-<id>.<ext>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('quote-docs', 'quote-docs', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf'];

drop policy if exists "quote-docs admin all" on storage.objects;
create policy "quote-docs admin all" on storage.objects for all to authenticated
  using (bucket_id = 'quote-docs' and public.is_admin())
  with check (bucket_id = 'quote-docs' and public.is_admin());
