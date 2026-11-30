-- Read-only: run in the same project's SQL Editor before changing anything.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets where id = 'jdfilm-assets';

-- Include general policies too: permissive policies combine with OR.
-- Do not remove policies for other buckets as part of this setup.
select policyname, roles, cmd, qual, with_check
from pg_policies where schemaname = 'storage' and tablename = 'objects'
order by policyname;

select id, admin_user_id from public.jdfilm_site_settings where id = 'main';
