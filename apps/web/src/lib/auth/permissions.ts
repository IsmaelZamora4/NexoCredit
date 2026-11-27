import type { PlatformRole, StoreMembership, StoreRole } from './roles';

export interface AuthorizationContext {
  status: 'unavailable' | 'inactive' | 'pending' | 'ready';
  userId: string | null;
  platformRoles: PlatformRole[];
  memberships: StoreMembership[];
  selectedStoreId: string | null;
  selectedStoreRole: StoreRole | null;
}

export const emptyAuthorizationContext = (): AuthorizationContext => ({
  status: 'pending',
  userId: null,
  platformRoles: [],
  memberships: [],
  selectedStoreId: null,
  selectedStoreRole: null,
});

export function canAccessPlatformAdmin(context: AuthorizationContext): boolean {
  return context.status === 'ready' && context.platformRoles.includes('super_admin');
}

export function getAppEntryRedirect(context: AuthorizationContext): '/app/admin' | null {
  return canAccessPlatformAdmin(context) ? '/app/admin' : null;
}

export function getRoleRouteRedirect(pathname: string, context: AuthorizationContext): string | null {
  if (pathname === '/app/customer/link') {
    if (context.status === 'unavailable') return '/unauthorized?reason=setup';
    if (context.status === 'inactive') return '/unauthorized?reason=customer';
    return null;
  }

  const adminPath = pathname === '/app/admin' || pathname.startsWith('/app/admin/');
  if (adminPath && !canAccessPlatformAdmin(context)) {
    return `/unauthorized?reason=${context.status === 'unavailable' ? 'setup' : 'admin'}`;
  }

  const storePath = pathname === '/app/store' || pathname.startsWith('/app/store/');
  const customerPath = pathname === '/app/customer' || pathname.startsWith('/app/customer/');
  if (!storePath && !customerPath) return null;
  if (context.status === 'unavailable') return '/unauthorized?reason=setup';
  if (context.memberships.length > 1 && !context.selectedStoreId) return '/app?select=store';
  if (storePath && !canAccessStore(context)) return '/unauthorized?reason=store';
  if (customerPath && !canAccessCustomerPortal(context)) return '/unauthorized?reason=customer';
  return null;
}

export function canAccessStore(context: AuthorizationContext): boolean {
  return context.status === 'ready'
    && context.selectedStoreId !== null
    && context.selectedStoreRole === 'store_admin';
}

export function canAccessCustomerPortal(context: AuthorizationContext): boolean {
  return context.status === 'ready'
    && context.selectedStoreId !== null
    && context.selectedStoreRole === 'customer';
}

export function storeContextHref(path: '/app/store' | '/app/customer', storeId: string): string {
  return `${path}?store=${encodeURIComponent(storeId)}`;
}
