import { describe, expect, it } from 'vitest';
import { formatUnreadCount, presentNotification, type NotificationRecord } from './notifications';

const notification: NotificationRecord = {
  id: 'notification-1',
  recipient_role: 'store_admin',
  event_type: 'credit_sale',
  store_id: 'store-1',
  entity_id: 'sale-1',
  created_at: '2026-11-25T12:00:00.000Z',
  read_at: null,
};

describe('presentNotification', () => {
  it('links a store administrator to the sale in its own store context', () => {
    expect(presentNotification(notification, 'store_admin')).toEqual({
      title: 'Nueva venta a crédito',
      description: 'Se registró una venta en el establecimiento.',
      href: '/app/store/sales/sale-1?store=store-1',
    });
  });

  it('links a customer to their own purchase portal', () => {
    expect(presentNotification(notification, 'customer')).toEqual({
      title: 'Compra registrada',
      description: 'Una compra a crédito se agregó a tu cuenta.',
      href: '/app/customer/purchases/sale-1?store=store-1',
    });
  });

  it('routes customer-link, payment and statement events to the proper modules', () => {
    const linked = { ...notification, event_type: 'customer_linked' as const, entity_id: 'customer-1' };
    const payment = { ...notification, event_type: 'payment' as const, entity_id: 'payment-1' };
    const cut = { ...notification, event_type: 'account_cut' as const, entity_id: 'cut-1' };
    expect(presentNotification(linked, 'store_admin').href).toBe('/app/store/customers/customer-1?store=store-1');
    expect(presentNotification(linked, 'customer')).toEqual({
      title: 'Cuenta vinculada',
      description: 'Tu cuenta quedó vinculada al establecimiento.',
      href: '/app/customer?store=store-1',
    });
    expect(presentNotification(linked, 'super_admin').href).toBe('/app/admin/stores');
    expect(presentNotification(payment, 'store_admin').href).toBe('/app/store/payments?store=store-1');
    expect(presentNotification(payment, 'customer').href).toBe('/app/customer/payments?store=store-1');
    expect(presentNotification(cut, 'store_admin').href).toBe('/app/store/accounts/cuts/cut-1?store=store-1');
    expect(presentNotification(cut, 'customer').href).toBe('/app/customer/account?store=store-1');
  });

  it('routes due reminders to the role-specific obligation view', () => {
    const due = { ...notification, event_type: 'overdue' as const, entity_id: 'obligation-1' };
    expect(presentNotification(due, 'store_admin').href).toBe('/app/store/accounts?store=store-1');
    expect(presentNotification(due, 'customer').href).toBe('/app/customer/installments?store=store-1');
    expect(presentNotification({ ...due, event_type: 'due_soon' }, 'customer').title).toBe('Cuota próxima a vencer');
    expect(presentNotification({ ...due, event_type: 'due_today' }, 'store_admin').title).toBe('Cuota vence hoy');
  });

  it('keeps platform alerts in authorized administration routes', () => {
    const storeCreated = { ...notification, event_type: 'store_created' as const, entity_id: 'store-1' };
    const storeStatus = { ...notification, event_type: 'store_status_changed' as const, entity_id: 'store-1' };
    const membershipChanged = { ...notification, event_type: 'membership_changed' as const, entity_id: 'membership-1' };
    expect(presentNotification(storeCreated, 'super_admin').href).toBe('/app/admin/stores');
    expect(presentNotification(storeStatus, 'super_admin').href).toBe('/app/admin/stores');
    expect(presentNotification(membershipChanged, 'super_admin').href).toBe('/app/admin/stores');
  });

  it('routes membership alerts to each recipient role and selected store context', () => {
    const membershipChanged = { ...notification, event_type: 'membership_changed' as const };
    expect(presentNotification(membershipChanged, 'store_admin').href).toBe('/app/store?store=store-1');
    expect(presentNotification(membershipChanged, 'customer').href).toBe('/app/customer?store=store-1');
    expect(presentNotification({ ...membershipChanged, store_id: null }, 'store_admin').href).toBe('/app/store');
    expect(presentNotification({ ...membershipChanged, store_id: null }, 'customer').href).toBe('/app/customer');
    expect(presentNotification(membershipChanged, 'profile').href).toBe('/app/profile');
  });

  it('keeps historical platform alerts within the recipient workspace', () => {
    const storeStatus = { ...notification, event_type: 'store_status_changed' as const };
    expect(presentNotification(storeStatus, 'super_admin').href).toBe('/app/admin/stores');
    expect(presentNotification(storeStatus, 'store_admin').href).toBe('/app/store?store=store-1');
    expect(presentNotification(storeStatus, 'customer').href).toBe('/app/customer?store=store-1');
  });

  it('presents personal, customer and catalog events with contextual routes', () => {
    const profile = { ...notification, recipient_role: 'profile' as const, store_id: null, event_type: 'profile_avatar_updated' as const };
    const customer = { ...notification, event_type: 'customer_created' as const };
    const catalog = { ...notification, event_type: 'catalog_item_updated' as const, entity_label: 'Embrague Bosch' };
    expect(presentNotification(profile, 'profile')).toEqual({
      title: 'Foto de perfil actualizada',
      description: 'Tu foto de perfil se actualizó correctamente.',
      href: '/app/profile',
    });
    expect(presentNotification(customer, 'store_admin').href).toBe('/app/store/customers?store=store-1');
    expect(presentNotification(catalog, 'store_admin').description).toBe('Se guardaron los cambios de Embrague Bosch.');
    expect(presentNotification({ ...catalog, store_id: null, entity_id: 'catalog-item-1', entity_label: null }, 'store_admin').href).toBe('/app/store/catalog/catalog-item-1');
  });

  it('formats unread badges as hidden, numeric through nine, then +9', () => {
    expect(formatUnreadCount(0)).toBeNull();
    expect(formatUnreadCount(1)).toBe('1');
    expect(formatUnreadCount(2)).toBe('2');
    expect(formatUnreadCount(9)).toBe('9');
    expect(formatUnreadCount(10)).toBe('+9');
    expect(formatUnreadCount(500)).toBe('+9');
  });

  it('distinguishes a profile photo removal from an update', () => {
    const removed = { ...notification, recipient_role: 'profile' as const, store_id: null, event_type: 'profile_avatar_removed' as const };
    expect(presentNotification(removed, 'profile').title).toBe('Foto de perfil eliminada');
  });
});
