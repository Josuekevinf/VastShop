-- Espaces de stockage : photos publiques, pièces d'identité et business plans privés.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 15728640, array['image/jpeg','image/png','image/webp']),
  ('kyc-documents', 'kyc-documents', false, 10485760, array['image/jpeg','image/png','application/pdf']),
  ('business-plans', 'business-plans', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "media insert own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "kyc insert own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'kyc-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "kyc read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'kyc-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "plans insert own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'business-plans' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "plans read" on storage.objects for select to authenticated
  using (bucket_id = 'business-plans' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.can_read_plan_file(name)));
create policy "plans delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'business-plans' and (storage.foldername(name))[1] = (select auth.uid())::text);
