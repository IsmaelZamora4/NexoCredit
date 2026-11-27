import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { AuthorizationContext } from './permissions';
import { emptyAuthorizationContext } from './permissions';
import type { StoreMembership } from './roles';

interface ProfileRow { id: string; status: 'active' | 'inactive' }
interface PlatformRoleRow { role: 'super_admin'; status: 'active' | 'inactive' }
interface MembershipRow { store_id: string; role: 'store_admin' | 'customer'; status: 'active' | 'inactive' }
interface StoreRow { id: string; name: string; slug: string; status: 'active' | 'inactive' }

export async function resolveAuthorizationContext(
  supabase: SupabaseClient,
  user: User,
  requestedStoreId: string | null,
): Promise<AuthorizationContext> {
  try {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id,status')
      .eq('id', user.id)
      .maybeSingle();
    if (profileError) return { ...emptyAuthorizationContext(), status: 'unavailable', userId: user.id };
    if (!profile) return { ...emptyAuthorizationContext(), status: 'pending', userId: user.id };
    if ((profile as ProfileRow).status !== 'active') {
      return { ...emptyAuthorizationContext(), status: 'inactive', userId: user.id };
    }

    const [rolesResult, membershipsResult] = await Promise.all([
      supabase.from('platform_roles').select('role,status').eq('user_id', user.id),
      supabase.from('store_memberships').select('store_id,role,status').eq('user_id', user.id),
    ]);
    if (rolesResult.error || membershipsResult.error) {
      return { ...emptyAuthorizationContext(), status: 'unavailable', userId: user.id };
    }

    const platformRoles = ((rolesResult.data ?? []) as PlatformRoleRow[])
      .filter((role) => role.status === 'active' && role.role === 'super_admin')
      .map((role) => role.role);
    const hasInactivePlatformRole = ((rolesResult.data ?? []) as PlatformRoleRow[])
      .some((role) => role.status === 'inactive');
    const membershipRows = (membershipsResult.data ?? []) as MembershipRow[];
    const ids = [...new Set(membershipRows.map((membership) => membership.store_id))];
    const storesResult = ids.length
      ? await supabase.from('stores').select('id,name,slug,status').in('id', ids)
      : { data: [], error: null };
    if (storesResult.error) return { ...emptyAuthorizationContext(), status: 'unavailable', userId: user.id };

    const stores = new Map(((storesResult.data ?? []) as StoreRow[])
      .filter((store) => store.status === 'active')
      .map((store) => [store.id, store]));
    const memberships: StoreMembership[] = membershipRows.flatMap((membership) => {
      const store = stores.get(membership.store_id);
      if (membership.status !== 'active' || !store) return [];
      return [{ storeId: store.id, storeName: store.name, storeSlug: store.slug, role: membership.role }];
    });

    const selected = requestedStoreId
      ? memberships.find((membership) => membership.storeId === requestedStoreId) ?? null
      : memberships.length === 1 ? memberships[0] : null;

    return {
      status: platformRoles.length || memberships.length
        ? 'ready'
        : membershipRows.length || hasInactivePlatformRole ? 'inactive' : 'pending',
      userId: user.id,
      platformRoles,
      memberships,
      selectedStoreId: selected?.storeId ?? null,
      selectedStoreRole: selected?.role ?? null,
    };
  } catch {
    return { ...emptyAuthorizationContext(), status: 'unavailable', userId: user.id };
  }
}
