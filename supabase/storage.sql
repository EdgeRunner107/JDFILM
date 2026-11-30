-- Same Supabase project as public.jdfilm_site_settings. No literal UID needed.
-- Reuse this bucket and named policies; do not create a second bucket.
begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('jdfilm-assets', 'jdfilm-assets', true, 5242880,
        array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
set public = true, file_size_limit = 5242880,
    allowed_mime_types = array['image/png','image/jpeg','image/webp']
where storage.buckets.public is distinct from true
   or storage.buckets.file_size_limit is distinct from 5242880
   or storage.buckets.allowed_mime_types is distinct from array['image/png','image/jpeg','image/webp'];

-- Existing named policies are retained. Inspect storage-check.sql first:
-- policies with the same name must already have the intended restrictions.
do $$
begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='jdfilm_assets_public_read') then
    create policy jdfilm_assets_public_read on storage.objects for select to anon, authenticated
      using (bucket_id = 'jdfilm-assets');
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='jdfilm_assets_admin_insert') then
    create policy jdfilm_assets_admin_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'jdfilm-assets'
        and (storage.foldername(name))[1] = (select auth.uid())::text
        and exists (select 1 from public.jdfilm_site_settings s where s.id='main' and s.admin_user_id=(select auth.uid())));
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='jdfilm_assets_admin_update') then
    create policy jdfilm_assets_admin_update on storage.objects for update to authenticated
      using (bucket_id = 'jdfilm-assets' and exists (select 1 from public.jdfilm_site_settings s where s.id='main' and s.admin_user_id=(select auth.uid())))
      with check (bucket_id = 'jdfilm-assets' and exists (select 1 from public.jdfilm_site_settings s where s.id='main' and s.admin_user_id=(select auth.uid())));
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='jdfilm_assets_admin_delete') then
    create policy jdfilm_assets_admin_delete on storage.objects for delete to authenticated
      using (bucket_id = 'jdfilm-assets' and exists (select 1 from public.jdfilm_site_settings s where s.id='main' and s.admin_user_id=(select auth.uid())));
  end if;
end;
$$;
commit;
