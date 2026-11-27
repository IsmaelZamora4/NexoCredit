import { storeContextHref } from './auth/permissions';

export type NotificationEventType =
  | 'store_created'
  | 'store_updated'
  | 'store_status_changed'
  | 'membership_changed'
  | 'customer_linked'
  | 'customer_created'
  | 'customer_updated'
  | 'customer_status_changed'
  | 'catalog_item_created'
  | 'catalog_item_updated'
  | 'catalog_item_status_changed'
  | 'profile_name_updated'
  | 'profile_avatar_updated'
  | 'profile_avatar_removed'
  | 'profile_email_change_requested'
  | 'profile_email_changed'
  | 'profile_password_updated'
  | 'credit_sale'
  | 'payment'
  | 'account_cut'
  | 'due_soon'
  | 'due_today'
  | 'overdue';

export type NotificationAudience = 'super_admin' | 'store_admin' | 'customer' | 'profile';

export interface NotificationRecord {
  id: string;
  recipient_role: NotificationAudience;
  event_type: NotificationEventType;
  store_id: string | null;
  entity_id: string;
  entity_label?: string | null;
  created_at: string;
  read_at: string | null;
}

export interface NotificationPresentation {
  title: string;
  description: string;
  href: string;
}

export function formatUnreadCount(count: number): string | null {
  if (count <= 0) return null;
  return count >= 10 ? '+9' : String(count);
}

export function announceNotificationChange(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('nexocredit:notifications-invalidated'));
}

function authorizedWorkspaceHref(audience: NotificationAudience, storeId: string | null): string {
  if (audience === 'super_admin') return '/app/admin/stores';
  if (audience === 'profile') return '/app/profile';
  const path = audience === 'store_admin' ? '/app/store' : '/app/customer';
  return storeId ? storeContextHref(path, storeId) : path;
}

export function presentNotification(
  notification: NotificationRecord,
  audience: NotificationAudience,
): NotificationPresentation {
  const storeQuery = notification.store_id ? `?store=${encodeURIComponent(notification.store_id)}` : '';
  const isStoreAdmin = audience === 'store_admin';

  switch (notification.event_type) {
    case 'profile_name_updated':
      return { title: 'Nombre actualizado', description: 'Tu nombre de perfil se actualizó correctamente.', href: '/app/profile' };
    case 'profile_avatar_updated':
      return { title: 'Foto de perfil actualizada', description: 'Tu foto de perfil se actualizó correctamente.', href: '/app/profile' };
    case 'profile_avatar_removed':
      return { title: 'Foto de perfil eliminada', description: 'Tu foto se quitó del perfil correctamente.', href: '/app/profile' };
    case 'profile_email_change_requested':
      return { title: 'Cambio de correo solicitado', description: 'La solicitud de cambio de correo quedó pendiente de confirmación.', href: '/app/profile' };
    case 'profile_email_changed':
      return { title: 'Correo actualizado', description: 'El cambio de correo se confirmó correctamente.', href: '/app/profile' };
    case 'profile_password_updated':
      return { title: 'Contraseña actualizada', description: 'La contraseña de tu cuenta se actualizó correctamente.', href: '/app/profile' };
    case 'store_created':
      return {
        title: 'Nuevo establecimiento',
        description: 'Se registró un establecimiento en NexoCredit.',
        href: authorizedWorkspaceHref(audience, notification.store_id),
      };
    case 'store_status_changed':
      return {
        title: 'Estado de establecimiento actualizado',
        description: 'Cambió el estado de un establecimiento.',
        href: authorizedWorkspaceHref(audience, notification.store_id),
      };
    case 'store_updated':
      return { title: 'Establecimiento actualizado', description: 'Se guardaron los cambios del establecimiento.', href: authorizedWorkspaceHref(audience, notification.store_id) };
    case 'membership_changed':
      return {
        title: 'Membresía actualizada',
        description: 'Se modificó un acceso de administrador.',
        href: authorizedWorkspaceHref(audience, notification.store_id),
      };
    case 'customer_linked':
      if (audience === 'store_admin') {
        return {
          title: 'Cuenta de cliente vinculada',
          description: 'Un cliente vinculó su cuenta a una ficha comercial.',
          href: `/app/store/customers/${encodeURIComponent(notification.entity_id)}${storeQuery}`,
        };
      }
      return {
        title: audience === 'customer' ? 'Cuenta vinculada' : 'Cuenta de cliente vinculada',
        description: audience === 'customer'
          ? 'Tu cuenta quedó vinculada al establecimiento.'
          : 'Se vinculó una cuenta de cliente a un establecimiento.',
        href: authorizedWorkspaceHref(audience, notification.store_id),
      };
    case 'customer_created':
      return { title: 'Cliente registrado', description: 'Se agregó un nuevo cliente al establecimiento.', href: `/app/store/customers${storeQuery}` };
    case 'customer_updated':
      return { title: 'Cliente actualizado', description: 'Se guardaron los cambios de la ficha comercial.', href: `/app/store/customers/${encodeURIComponent(notification.entity_id)}${storeQuery}` };
    case 'customer_status_changed':
      return { title: 'Estado del cliente actualizado', description: 'Cambió el estado de una ficha comercial.', href: `/app/store/customers/${encodeURIComponent(notification.entity_id)}${storeQuery}` };
    case 'catalog_item_created':
      return { title: 'Artículo registrado', description: `${notification.entity_label ?? 'Un producto o servicio'} se agregó al catálogo.`, href: `/app/store/catalog${storeQuery}` };
    case 'catalog_item_updated':
      return { title: 'Artículo actualizado', description: `Se guardaron los cambios de ${notification.entity_label ?? 'un producto o servicio'}.`, href: `/app/store/catalog/${encodeURIComponent(notification.entity_id)}${storeQuery}` };
    case 'catalog_item_status_changed':
      return { title: 'Estado del artículo actualizado', description: `Cambió el estado de ${notification.entity_label ?? 'un producto o servicio'}.`, href: `/app/store/catalog/${encodeURIComponent(notification.entity_id)}${storeQuery}` };
    case 'credit_sale':
      return isStoreAdmin
        ? {
            title: 'Nueva venta a crédito',
            description: 'Se registró una venta en el establecimiento.',
            href: `/app/store/sales/${encodeURIComponent(notification.entity_id)}${storeQuery}`,
          }
        : {
            title: 'Compra registrada',
            description: 'Una compra a crédito se agregó a tu cuenta.',
            href: `/app/customer/purchases/${encodeURIComponent(notification.entity_id)}${storeQuery}`,
          };
    case 'payment':
      return isStoreAdmin
        ? {
            title: 'Pago recibido',
            description: 'Se registró un pago en el establecimiento.',
            href: `/app/store/payments${storeQuery}`,
          }
        : {
            title: 'Pago registrado',
            description: 'Se registró un pago en tu cuenta.',
            href: `/app/customer/payments${storeQuery}`,
          };
    case 'account_cut':
      return isStoreAdmin
        ? {
            title: 'Corte de cuenta generado',
            description: 'Se generó un nuevo estado de cuenta.',
            href: `/app/store/accounts/cuts/${encodeURIComponent(notification.entity_id)}${storeQuery}`,
          }
        : {
            title: 'Estado de cuenta disponible',
            description: 'Ya puedes revisar el estado de tu cuenta.',
            href: `/app/customer/account${storeQuery}`,
          };
    case 'due_soon':
    case 'due_today':
    case 'overdue': {
      const titles = {
        due_soon: 'Cuota próxima a vencer',
        due_today: 'Cuota vence hoy',
        overdue: 'Cuota vencida',
      };
      const descriptions = {
        due_soon: isStoreAdmin ? 'Una cuota vence dentro de tres días.' : 'Una de tus cuotas vence dentro de tres días.',
        due_today: isStoreAdmin ? 'Una cuota vence hoy.' : 'Una de tus cuotas vence hoy.',
        overdue: isStoreAdmin ? 'Hay una cuota pendiente después de su vencimiento.' : 'Tienes una cuota pendiente después de su vencimiento.',
      };
      return {
        title: titles[notification.event_type],
        description: descriptions[notification.event_type],
        href: isStoreAdmin
          ? `/app/store/accounts${storeQuery}`
          : `/app/customer/installments${storeQuery}`,
      };
    }
  }
}
