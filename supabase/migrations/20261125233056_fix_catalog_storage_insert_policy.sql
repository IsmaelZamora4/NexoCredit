-- Corrige el segmento evaluado por la política INSERT de Storage.
-- Debe comparar la ruta del objeto, no el nombre del establecimiento.
alter policy nexocredit_catalog_insert_store_admin on storage.objects
with check (
  bucket_id = 'nexocredit-catalog'
  and exists (
    select 1 from public.stores as store
    where store.id::text = (storage.foldername(name))[1]
      and (select private.has_store_role(store.id, 'store_admin'))
  )
);
