import { ActionError, defineAction } from 'astro:actions';
import {
  profileAvatarSchema,
  updateProfileEmailSchema,
  updateProfileNameSchema,
  updateProfilePasswordSchema,
} from '@/lib/profile-schemas';
import { PROFILE_AVATAR_BUCKET } from '@/lib/profile';

const avatarTypes = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

async function requireAuthenticatedUser(supabase: App.Locals['supabase']) {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new ActionError({ code: 'UNAUTHORIZED', message: 'Inicia sesión para editar tu perfil.' });
  }
  return data.user;
}

async function hasValidImageHeader(file: File): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.type === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte);
  if (file.type === 'image/webp') {
    return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF'
      && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  }
  return false;
}

export const profileActions = {
  updateProfileName: defineAction({
    input: updateProfileNameSchema,
    handler: async ({ fullName }, context) => {
      const user = await requireAuthenticatedUser(context.locals.supabase);
      const { data, error } = await context.locals.supabase
        .from('profiles')
        .update({ full_name: fullName })
        .eq('id', user.id)
        .select('id')
        .maybeSingle();

      if (error || !data) {
        throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se pudo guardar el nombre del perfil.' });
      }
      return { success: true };
    },
  }),

  updateProfileEmail: defineAction({
    input: updateProfileEmailSchema,
    handler: async ({ email }, context) => {
      const user = await requireAuthenticatedUser(context.locals.supabase);
      if (!user.email) throw new ActionError({ code: 'BAD_REQUEST', message: 'Esta cuenta no tiene un correo para actualizar.' });
      if (user.email.toLocaleLowerCase('en-US') === email) {
        return { success: true, message: 'Ese correo ya está vinculado a tu cuenta.' };
      }

      const { error } = await context.locals.supabase.auth.updateUser({ email });
      if (error) {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'No se pudo iniciar el cambio. Revisa el correo o inténtalo más tarde.' });
      }
      return { success: true, message: 'Revisa tu correo actual y el nuevo para confirmar el cambio.' };
    },
  }),

  updateProfilePassword: defineAction({
    input: updateProfilePasswordSchema,
    handler: async ({ password }, context) => {
      await requireAuthenticatedUser(context.locals.supabase);
      const { error } = await context.locals.supabase.auth.updateUser({ password });
      if (error) {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'No se pudo actualizar la contraseña. Inténtalo nuevamente.' });
      }
      return { success: true };
    },
  }),

  uploadProfileAvatar: defineAction({
    accept: 'form',
    input: profileAvatarSchema,
    handler: async ({ avatar }, context) => {
      const user = await requireAuthenticatedUser(context.locals.supabase);
      if (!(await hasValidImageHeader(avatar))) {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'El archivo no contiene una imagen JPG, PNG o WebP válida.' });
      }

      const { data: current, error: currentError } = await context.locals.supabase
        .from('profiles')
        .select('avatar_path')
        .eq('id', user.id)
        .maybeSingle();
      if (currentError || !current) {
        throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se encontró tu perfil para guardar la foto.' });
      }

      const extension = avatarTypes[avatar.type as keyof typeof avatarTypes];
      const avatarPath = `${user.id}/${crypto.randomUUID()}.${extension}`;
      const storage = context.locals.supabase.storage.from(PROFILE_AVATAR_BUCKET);
      const { error: uploadError } = await storage.upload(avatarPath, avatar, {
        contentType: avatar.type,
        cacheControl: '3600',
        upsert: false,
      });
      if (uploadError) {
        throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se pudo subir la foto. Inténtalo nuevamente.' });
      }

      const { data: updated, error: updateError } = await context.locals.supabase
        .from('profiles')
        .update({ avatar_path: avatarPath })
        .eq('id', user.id)
        .select('avatar_path')
        .maybeSingle();
      if (updateError || !updated) {
        await storage.remove([avatarPath]);
        throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se pudo asociar la foto a tu perfil.' });
      }

      const oldPath = current.avatar_path as string | null;
      const cleanupPending = Boolean(oldPath && oldPath.startsWith(`${user.id}/`) && oldPath !== avatarPath
        && (await storage.remove([oldPath])).error);
      return { success: true, cleanupPending };
    },
  }),

  removeProfileAvatar: defineAction({
    handler: async (_input, context) => {
      const user = await requireAuthenticatedUser(context.locals.supabase);
      const { data: current, error: currentError } = await context.locals.supabase
        .from('profiles').select('avatar_path').eq('id', user.id).maybeSingle();
      if (currentError || !current) {
        throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se encontró tu perfil para quitar la foto.' });
      }
      const oldPath = current.avatar_path as string | null;
      if (!oldPath) return { success: true, changed: false, cleanupPending: false };

      const { data, error } = await context.locals.supabase.from('profiles')
        .update({ avatar_path: null }).eq('id', user.id).select('id').maybeSingle();
      if (error || !data) {
        throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se pudo quitar la foto del perfil.' });
      }

      const cleanupPending = !oldPath.startsWith(`${user.id}/`)
        || Boolean((await context.locals.supabase.storage.from(PROFILE_AVATAR_BUCKET).remove([oldPath])).error);
      return { success: true, changed: true, cleanupPending };
    },
  }),
};
