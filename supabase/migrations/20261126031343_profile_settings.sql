-- Perfil de usuario: foto privada en Storage y edición limitada de datos propios.

alter table public.profiles
  add column avatar_path text,
  add constraint profiles_avatar_path_length check (avatar_path is null or char_length(avatar_path) <= 512),
  add constraint profiles_avatar_path_owner_check check (
    avatar_path is null or avatar_path ~ ('^' || id::text || '/[^/]+$')
  );

grant update (full_name, avatar_path) on table public.profiles to authenticated;

alter policy profiles_update_self_name on public.profiles rename to profiles_update_self_details;

do $$
declare
  v_bucket storage.buckets%rowtype;
begin
  select * into v_bucket from storage.buckets where id = 'nexocredit-avatars';
  if not found then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('nexocredit-avatars', 'nexocredit-avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);
  elsif v_bucket.public
     or v_bucket.file_size_limit <> 5242880
     or v_bucket.allowed_mime_types is distinct from array['image/jpeg', 'image/png', 'image/webp'] then
    raise exception 'El bucket nexocredit-avatars existe con una configuración incompatible.';
  end if;
end;
$$;

create policy nexocredit_profile_avatars_select_own on storage.objects
for select to authenticated
using (
  bucket_id = 'nexocredit-avatars'
  and (storage.foldername(objects.name))[1] = (select auth.uid())::text
);

create policy nexocredit_profile_avatars_insert_own on storage.objects
for insert to authenticated
with check (
  bucket_id = 'nexocredit-avatars'
  and (storage.foldername(objects.name))[1] = (select auth.uid())::text
);

create policy nexocredit_profile_avatars_delete_own on storage.objects
for delete to authenticated
using (
  bucket_id = 'nexocredit-avatars'
  and (storage.foldername(objects.name))[1] = (select auth.uid())::text
);
