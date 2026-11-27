begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users (id, email) values
  ('a1000000-0000-4000-8000-000000000001', 'profile-a@test.invalid'),
  ('a1000000-0000-4000-8000-000000000002', 'profile-b@test.invalid');
insert into storage.objects (bucket_id, name) values
  ('nexocredit-avatars', 'a1000000-0000-4000-8000-000000000001/existing.webp'),
  ('nexocredit-avatars', 'a1000000-0000-4000-8000-000000000002/existing.webp');

select ok((select count(*) = 1 from information_schema.columns
  where table_schema = 'public' and table_name = 'profiles' and column_name = 'avatar_path'), 'avatar path column exists');
select ok(has_column_privilege('authenticated', 'public.profiles', 'full_name', 'UPDATE'), 'authenticated can update full name');
select ok(has_column_privilege('authenticated', 'public.profiles', 'avatar_path', 'UPDATE'), 'authenticated can update avatar path');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'status', 'UPDATE'), 'authenticated cannot update account status');
select ok((select count(*) = 1 from pg_catalog.pg_constraint
  where conrelid = 'public.profiles'::regclass and conname = 'profiles_avatar_path_owner_check'), 'avatar path must belong to profile owner');
select ok((select count(*) = 1 from storage.buckets
  where id = 'nexocredit-avatars' and not public and file_size_limit = 5242880
    and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']), 'avatar bucket is private and image-limited');
select is((select count(*)::integer from pg_catalog.pg_policies
  where schemaname = 'storage' and tablename = 'objects' and policyname like 'nexocredit_profile_avatars_%'), 3, 'three avatar policies exist');
select ok((select roles @> array['authenticated']::name[] and qual like '%auth.uid()%'
  from pg_catalog.pg_policies where schemaname = 'storage' and policyname = 'nexocredit_profile_avatars_select_own'), 'avatar read policy scopes authenticated owner');
select ok((select roles @> array['authenticated']::name[] and with_check like '%auth.uid()%'
  from pg_catalog.pg_policies where schemaname = 'storage' and policyname = 'nexocredit_profile_avatars_insert_own'), 'avatar upload policy scopes authenticated owner');
select ok((select roles @> array['authenticated']::name[] and qual like '%auth.uid()%'
  from pg_catalog.pg_policies where schemaname = 'storage' and policyname = 'nexocredit_profile_avatars_delete_own'), 'avatar delete policy scopes authenticated owner');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
select is((select count(*)::integer from public.profiles), 1, 'user reads own profile only');
select is((select count(*)::integer from public.profiles where id = 'a1000000-0000-4000-8000-000000000002'), 0, 'user cannot read another profile');
select is((select count(*)::integer from storage.objects where bucket_id = 'nexocredit-avatars'), 1, 'user reads own avatar object only');
select is((select count(*)::integer from storage.objects where name like 'a1000000-0000-4000-8000-000000000002/%'), 0, 'user cannot read another avatar object');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('nexocredit-avatars', 'a1000000-0000-4000-8000-000000000001/new.webp')$$, 'user uploads into own folder');
select lives_ok($$update public.profiles set full_name = 'Perfil A', avatar_path = 'a1000000-0000-4000-8000-000000000001/avatar.webp' where id = auth.uid()$$, 'user updates own name and avatar path');
select is((select full_name || ':' || avatar_path from public.profiles where id = auth.uid()), 'Perfil A:a1000000-0000-4000-8000-000000000001/avatar.webp', 'own profile changes persist');
select throws_ok($$update public.profiles set status = 'inactive' where id = auth.uid()$$, '42501', null, 'user cannot change own status');
select throws_ok($$update public.profiles set avatar_path = 'a1000000-0000-4000-8000-000000000002/avatar.webp' where id = auth.uid()$$, '23514', null, 'profile cannot point at another user avatar');

select * from finish();
rollback;
