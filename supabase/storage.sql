-- Run once in the SAME Supabase project's SQL Editor as jdfilm_site_settings.
-- No existing settings rows, Auth users or other buckets/policies are changed.
begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('jdfilm-assets', 'jdfilm-assets', true, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

-- If this named bucket already exists, inspect its public flag and limits in
-- Storage before proceeding. Deliberately do not overwrite existing settings.
drop policy if exists "jdfilm_assets_public_read" on storage.objects;
create policy "jdfilm_assets_public_read" on storage.objects for select to anon, authenticated
using (bucket_id = 'jdfilm-assets');

drop policy if exists "jdfilm_assets_admin_insert" on storage.objects;
create policy "jdfilm_assets_admin_insert" on storage.objects for insert to authenticated
with check (bucket_id = 'jdfilm-assets'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (select 1 from public.jdfilm_site_settings s where s.id = 'main' and s.admin_user_id = (select auth.uid())));

drop policy if exists "jdfilm_assets_admin_update" on storage.objects;
create policy "jdfilm_assets_admin_update" on storage.objects for update to authenticated
using (bucket_id = 'jdfilm-assets'
  and exists (select 1 from public.jdfilm_site_settings s where s.id = 'main' and s.admin_user_id = (select auth.uid())))
with check (bucket_id = 'jdfilm-assets'
  and exists (select 1 from public.jdfilm_site_settings s where s.id = 'main' and s.admin_user_id = (select auth.uid())));

drop policy if exists "jdfilm_assets_admin_delete" on storage.objects;
create policy "jdfilm_assets_admin_delete" on storage.objects for delete to authenticated
using (bucket_id = 'jdfilm-assets'
  and exists (select 1 from public.jdfilm_site_settings s where s.id = 'main' and s.admin_user_id = (select auth.uid())));
commit;
