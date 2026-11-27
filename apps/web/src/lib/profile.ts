import type { SupabaseClient } from '@supabase/supabase-js';

export const PROFILE_AVATAR_BUCKET = 'nexocredit-avatars';
const signedUrlLifetimeSeconds = 10 * 60;

export interface ProfileRecord {
  id: string;
  full_name: string | null;
  status: 'active' | 'inactive';
  avatar_path: string | null;
  created_at: string;
  updated_at: string;
}

export async function readOwnProfile(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id,full_name,status,avatar_path,created_at,updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return { profile: null, avatarUrl: null, unavailable: Boolean(error) };

  const profile = data as unknown as ProfileRecord;
  const belongsToUser = profile.avatar_path?.startsWith(`${userId}/`) ?? false;
  if (!belongsToUser || !profile.avatar_path) return { profile, avatarUrl: null, unavailable: false };

  const { data: signedImage, error: storageError } = await supabase.storage
    .from(PROFILE_AVATAR_BUCKET)
    .createSignedUrl(profile.avatar_path, signedUrlLifetimeSeconds);

  return { profile, avatarUrl: storageError ? null : signedImage.signedUrl, unavailable: false };
}
