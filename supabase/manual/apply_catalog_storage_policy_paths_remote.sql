-- Aplicación manual del contenido de 20261125234950_qualify_catalog_storage_policy_paths.sql.
-- No es una migración adicional. Ejecutar una vez en SQL Editor, en el proyecto confirmado.
begin;

alter policy nexocredit_catalog_select_store_admin on storage.objects
using (
  bucket_id = 'nexocredit-catalog'
  and exists (
    select 1 from public.stores as store
    where store.id::text = (storage.foldername(objects.name))[1]
      and (select private.has_store_role(store.id, 'store_admin'))
  )
);

alter policy nexocredit_catalog_insert_store_admin on storage.objects
with check (
  bucket_id = 'nexocredit-catalog'
  and exists (
    select 1 from public.stores as store
    where store.id::text = (storage.foldername(objects.name))[1]
      and (select private.has_store_role(store.id, 'store_admin'))
  )
);

alter policy nexocredit_catalog_delete_store_admin on storage.objects
using (
  bucket_id = 'nexocredit-catalog'
  and exists (
    select 1 from public.stores as store
    where store.id::text = (storage.foldername(objects.name))[1]
      and (select private.has_store_role(store.id, 'store_admin'))
  )
);

commit;
