-- Califica la ruta externa para evitar resolver "name" como stores.name
-- dentro de los subqueries de las políticas de Storage.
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
