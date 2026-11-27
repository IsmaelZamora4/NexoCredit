-- Aplicación manual del contenido de 20261125233056_fix_catalog_storage_insert_policy.sql.
-- No es una migración adicional. Ejecutar una vez en SQL Editor, en el proyecto confirmado.
begin;

alter policy nexocredit_catalog_insert_store_admin on storage.objects
with check (
  bucket_id = 'nexocredit-catalog'
  and exists (
    select 1 from public.stores as store
    where store.id::text = (storage.foldername(name))[1]
      and (select private.has_store_role(store.id, 'store_admin'))
  )
);

commit;
