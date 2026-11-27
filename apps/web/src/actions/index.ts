import { ActionError, defineAction } from 'astro:actions';
import {
  activateAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@/lib/auth-schemas';
import { invalidCredentialsMessage } from '@/lib/auth-routes';
import { getAppOrigin } from '@/lib/supabase/config';
import { businessActions } from './business';
import { financialActions } from '@/lib/financial-actions';
import { notificationActions } from './notifications';
import { profileActions } from './profile';

export const server = {
  ...businessActions,
  ...financialActions,
  ...notificationActions,
  ...profileActions,
  signIn: defineAction({
    input: loginSchema,
    handler: async (input, context) => {
      const { error } = await context.locals.supabase.auth.signInWithPassword(input);
      if (error) return { success: false, message: invalidCredentialsMessage };
      context.cookies.delete('nexocredit-recovery', { path: '/' });
      context.cookies.delete('nexocredit-invitation', { path: '/' });
      return { success: true };
    },
  }),

  registerAccount: defineAction({
    input: registerSchema,
    handler: async ({ fullName, email, password }, context) => {
      const { data, error } = await context.locals.supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: `${getAppOrigin()}/auth/callback`,
        },
      });
      if (error || !data.user) {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'No se pudo crear la cuenta. Revisa los datos o inténtalo más tarde.' });
      }
      return { success: true, requiresEmailConfirmation: !data.session };
    },
  }),

  signOut: defineAction({
    handler: async (_input, context) => {
      const { error } = await context.locals.supabase.auth.signOut();
      if (error) {
        const local = await context.locals.supabase.auth.signOut({ scope: 'local' });
        if (local.error) throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se pudo cerrar la sesión. Inténtalo nuevamente.' });
      }
      context.cookies.delete('nexocredit-recovery', { path: '/' });
      context.cookies.delete('nexocredit-invitation', { path: '/' });
      return { success: true };
    },
  }),

  requestPasswordReset: defineAction({
    input: forgotPasswordSchema,
    handler: async ({ email }, context) => {
      try {
        await context.locals.supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${getAppOrigin()}/auth/confirm?type=recovery`,
        });
      } catch {
        throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se pudo procesar la solicitud. Inténtalo más tarde.' });
      }
      return {
        success: true,
        message: 'Si existe una cuenta con ese correo, podrá continuar con un enlace de recuperación. La plataforma no confirma la entrega del correo.',
      };
    },
  }),

  updatePassword: defineAction({
    input: resetPasswordSchema,
    handler: async ({ password }, context) => {
      const recoveryUserId = context.cookies.get('nexocredit-recovery')?.value;
      const { data, error: userError } = await context.locals.supabase.auth.getUser();
      if (!recoveryUserId || userError || !data.user || recoveryUserId !== data.user.id) {
        context.cookies.delete('nexocredit-recovery', { path: '/' });
        throw new ActionError({ code: 'UNAUTHORIZED', message: 'El enlace de recuperación venció o no es válido. Solicita uno nuevo.' });
      }

      const { error } = await context.locals.supabase.auth.updateUser({ password });
      if (error) throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se pudo actualizar la contraseña. Inténtalo nuevamente.' });
      context.cookies.delete('nexocredit-recovery', { path: '/' });
      await context.locals.supabase.auth.signOut({ scope: 'local' });
      return { success: true };
    },
  }),

  activateAccount: defineAction({
    input: activateAccountSchema,
    handler: async ({ name, password }, context) => {
      const invitationUserId = context.cookies.get('nexocredit-invitation')?.value;
      const { data, error: userError } = await context.locals.supabase.auth.getUser();
      if (!invitationUserId || userError || !data.user || invitationUserId !== data.user.id) {
        context.cookies.delete('nexocredit-invitation', { path: '/' });
        throw new ActionError({ code: 'UNAUTHORIZED', message: 'La invitación venció o no es válida. Solicita una nueva invitación.' });
      }

      const { error } = await context.locals.supabase.auth.updateUser({ password, data: { full_name: name } });
      if (error) throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se pudo activar la cuenta. Inténtalo nuevamente.' });
      context.cookies.delete('nexocredit-invitation', { path: '/' });
      return { success: true };
    },
  }),
};
