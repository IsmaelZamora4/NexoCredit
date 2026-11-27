-- Evita que "name" se resuelva a stores.name dentro del subquery de la política.
alter policy nexocredit_catalog_insert_store_admin on storage.objects
with check (
  bucket_id = 'nexocredit-catalog'
  and exists (
    select 1 from public.stores as store
    where store.id::text = (storage.foldername(objects.name))[1]
      and (select private.has_store_role(store.id, 'store_admin'))
  )
);
