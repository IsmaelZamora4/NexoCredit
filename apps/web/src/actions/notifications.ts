import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { canAccessCustomerPortal, canAccessPlatformAdmin, canAccessStore } from '@/lib/auth/permissions';
import { resolveAuthorizationContext } from '@/lib/auth/context';

const notificationScopeSchema = z.object({ store_id: z.uuid().nullable().optional() });
const notificationIdSchema = notificationScopeSchema.extend({ id: z.uuid() });
const forbidden = () => new ActionError({ code: 'FORBIDDEN', message: 'No tienes permiso para consultar estas notificaciones.' });
const unavailable = () => new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se pudieron cargar las notificaciones. Inténtalo nuevamente.' });

function isMissingEntityLabel(error: { code?: string; message: string }): boolean {
  return (error.code === '42703' || error.code === 'PGRST204') && /entity_label/i.test(error.message);
}

async function authorizeScope(supabase: Parameters<typeof resolveAuthorizationContext>[0], storeId: string | null | undefined) {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Inicia sesión para continuar.' });
  const authorization = await resolveAuthorizationContext(supabase, data.user, storeId ?? null);
  if (storeId) {
    if (authorization.selectedStoreId !== storeId
      || (!canAccessStore(authorization) && !canAccessCustomerPortal(authorization))) throw forbidden();
  } else if (!canAccessPlatformAdmin(authorization) && authorization.memberships.length === 0) {
    throw forbidden();
  }
  return authorization;
}

export const notificationActions = {
  getUnreadNotificationCount: defineAction({
    input: notificationScopeSchema,
    handler: async ({ store_id }, context) => {
      await authorizeScope(context.locals.supabase, store_id);
      const supabase = context.locals.supabase;
      const { error: refreshError } = await supabase.rpc('refresh_my_due_notifications');
      if (refreshError) throw unavailable();
      const { count, error } = await supabase.from('user_notifications')
        .select('id', { count: 'exact', head: true })
        .is('resolved_at', null).is('read_at', null);
      if (error) throw unavailable();
      return { unreadCount: count ?? 0 };
    },
  }),

  listNotifications: defineAction({
    input: notificationScopeSchema,
    handler: async ({ store_id }, context) => {
      await authorizeScope(context.locals.supabase, store_id);
      const supabase = context.locals.supabase;
      let listQuery = supabase.from('user_notifications')
        .select('id,recipient_role,event_type,store_id,entity_id,entity_label,created_at,read_at')
        .is('resolved_at', null)
        .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(30);
      let unreadQuery = supabase.from('user_notifications').select('id', { count: 'exact', head: true })
        .is('resolved_at', null).is('read_at', null);
      const { error: refreshError } = await supabase.rpc('refresh_my_due_notifications');
      if (refreshError) throw unavailable();
      const [listResult, unreadResult] = await Promise.all([
        listQuery,
        unreadQuery,
      ]);
      if (unreadResult.error) throw unavailable();
      if (listResult.error) {
        if (!isMissingEntityLabel(listResult.error)) throw unavailable();
        const fallbackListResult = await supabase.from('user_notifications')
          .select('id,recipient_role,event_type,store_id,entity_id,created_at,read_at')
          .is('resolved_at', null)
          .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(30);
        if (fallbackListResult.error) throw unavailable();
        return { notifications: fallbackListResult.data ?? [], unreadCount: unreadResult.count ?? 0 };
      }
      return { notifications: listResult.data ?? [], unreadCount: unreadResult.count ?? 0 };
    },
  }),

  markNotificationRead: defineAction({
    input: notificationIdSchema,
    handler: async ({ id, store_id }, context) => {
      await authorizeScope(context.locals.supabase, store_id);
      const query = context.locals.supabase.from('user_notifications').update({ read_at: new Date().toISOString() })
        .eq('id', id).is('resolved_at', null);
      const { error } = await query;
      if (error) throw unavailable();
      return { success: true };
    },
  }),

  markAllNotificationsRead: defineAction({
    input: notificationScopeSchema,
    handler: async ({ store_id }, context) => {
      await authorizeScope(context.locals.supabase, store_id);
      const query = context.locals.supabase.from('user_notifications').update({ read_at: new Date().toISOString() })
        .is('read_at', null).is('resolved_at', null);
      const { error } = await query;
      if (error) throw unavailable();
      return { success: true };
    },
  }),
};
