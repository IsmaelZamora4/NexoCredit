import { describe, expect, it } from 'vitest';
import {
  canAccessCustomerPortal,
  canAccessPlatformAdmin,
  canAccessStore,
  emptyAuthorizationContext,
  getAppEntryRedirect,
  getRoleRouteRedirect,
  storeContextHref,
} from './permissions';

describe('permisos derivados del contexto SSR', () => {
  it('deniega cuando la lectura de permisos no está disponible', () => {
    const context = { ...emptyAuthorizationContext(), status: 'unavailable' as const, platformRoles: ['super_admin' as const], selectedStoreRole: 'store_admin' as const };
    expect(canAccessPlatformAdmin(context)).toBe(false);
    expect(canAccessStore(context)).toBe(false);
    expect(canAccessCustomerPortal(context)).toBe(false);
  });

  it('exige rol y establecimiento seleccionados para rutas de tienda', () => {
    const context = { ...emptyAuthorizationContext(), status: 'ready' as const };
    expect(canAccessPlatformAdmin({ ...context, platformRoles: ['super_admin'] })).toBe(true);
    expect(canAccessStore({ ...context, selectedStoreId: 'store-a', selectedStoreRole: 'store_admin' })).toBe(true);
    expect(canAccessStore({ ...context, selectedStoreId: 'store-a', selectedStoreRole: 'customer' })).toBe(false);
    expect(canAccessCustomerPortal({ ...context, selectedStoreId: 'store-a', selectedStoreRole: 'customer' })).toBe(true);
  });

  it('no concede acceso de tienda a un Super Admin sin membresías seleccionadas', () => {
    const context = { ...emptyAuthorizationContext(), status: 'ready' as const, platformRoles: ['super_admin' as const] };
    expect(canAccessPlatformAdmin(context)).toBe(true);
    expect(canAccessStore(context)).toBe(false);
    expect(canAccessCustomerPortal(context)).toBe(false);
    expect(getAppEntryRedirect(context)).toBe('/app/admin');
  });

  it('no redirige al panel de Super Admin a cuentas sin ese permiso activo', () => {
    const context = { ...emptyAuthorizationContext(), status: 'ready' as const };
    expect(getAppEntryRedirect(context)).toBeNull();
    expect(getAppEntryRedirect({ ...context, status: 'inactive' })).toBeNull();
  });

  it('no concede rutas de tienda si hay rol sin ID de establecimiento verificado', () => {
    const context = { ...emptyAuthorizationContext(), status: 'ready' as const, selectedStoreRole: 'store_admin' as const };
    expect(canAccessStore(context)).toBe(false);
    expect(canAccessCustomerPortal(context)).toBe(false);
  });

  it('construye un selector de establecimiento mediante una URL que el servidor vuelve a validar', () => {
    expect(storeContextHref('/app/store', 'store id/1')).toBe('/app/store?store=store%20id%2F1');
  });

  it('deniega la URL administrativa a cuentas sin rol activo y ante errores de autorización', () => {
    const context = { ...emptyAuthorizationContext(), status: 'ready' as const };
    expect(getRoleRouteRedirect('/app/admin', context)).toBe('/unauthorized?reason=admin');
    expect(getRoleRouteRedirect('/app/admin', { ...context, status: 'unavailable' })).toBe('/unauthorized?reason=setup');
    expect(getRoleRouteRedirect('/app/admin', { ...context, status: 'inactive' })).toBe('/unauthorized?reason=admin');
  });

  it('permite la ruta administrativa solo al Super Admin activo', () => {
    const context = { ...emptyAuthorizationContext(), status: 'ready' as const, platformRoles: ['super_admin' as const] };
    expect(getRoleRouteRedirect('/app/admin', context)).toBeNull();
    expect(getRoleRouteRedirect('/app/store', context)).toBe('/unauthorized?reason=store');
    expect(getRoleRouteRedirect('/app/customer', context)).toBe('/unauthorized?reason=customer');
  });

  it('limita rutas de tienda al rol activo correspondiente y exige seleccionar entre membresías', () => {
    const context = { ...emptyAuthorizationContext(), status: 'ready' as const };
    const memberships = [
      { storeId: 'store-a', storeName: 'A', storeSlug: 'a', role: 'store_admin' as const },
      { storeId: 'store-b', storeName: 'B', storeSlug: 'b', role: 'customer' as const },
    ];
    expect(getRoleRouteRedirect('/app/store', { ...context, memberships })).toBe('/app?select=store');
    expect(getRoleRouteRedirect('/app/customer', { ...context, memberships })).toBe('/app?select=store');
    expect(getRoleRouteRedirect('/app/store', { ...context, memberships, selectedStoreId: 'store-a', selectedStoreRole: 'store_admin' })).toBeNull();
    expect(getRoleRouteRedirect('/app/store', { ...context, memberships, selectedStoreId: 'store-b', selectedStoreRole: 'customer' })).toBe('/unauthorized?reason=store');
    expect(getRoleRouteRedirect('/app/customer', { ...context, memberships, selectedStoreId: 'store-b', selectedStoreRole: 'customer' })).toBeNull();
    expect(getRoleRouteRedirect('/app/customer', { ...context, memberships, selectedStoreId: 'store-a', selectedStoreRole: 'store_admin' })).toBe('/unauthorized?reason=customer');
  });

  it('falla cerrado en errores de datos y no altera rutas fuera de fase 07', () => {
    expect(getRoleRouteRedirect('/app/store', { ...emptyAuthorizationContext(), status: 'unavailable' })).toBe('/unauthorized?reason=setup');
    expect(getRoleRouteRedirect('/app/admin/other', { ...emptyAuthorizationContext(), status: 'ready', platformRoles: ['super_admin'] })).toBeNull();
    expect(getRoleRouteRedirect('/app/other', emptyAuthorizationContext())).toBeNull();
  });

  it('permite la página de reclamo de cuenta a usuarios autenticados sin rol aún', () => {
    expect(getRoleRouteRedirect('/app/customer/link', emptyAuthorizationContext())).toBeNull();
    expect(getRoleRouteRedirect('/app/customer/link', { ...emptyAuthorizationContext(), status: 'unavailable' })).toBe('/unauthorized?reason=setup');
    expect(getRoleRouteRedirect('/app/customer/link', { ...emptyAuthorizationContext(), status: 'inactive' })).toBe('/unauthorized?reason=customer');
  });
});
