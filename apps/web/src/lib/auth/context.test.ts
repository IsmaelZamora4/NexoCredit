import { describe, expect, it } from 'vitest';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { resolveAuthorizationContext } from './context';
import { canAccessCustomerPortal, canAccessPlatformAdmin, canAccessStore } from './permissions';

type Result = { data: unknown; error: unknown };

function clientFor(results: Record<string, Result>) {
  return {
    from(table: string) {
      const query = {
        select() { return query; },
        eq() { return query; },
        in() { return query; },
        maybeSingle() { return Promise.resolve(results[table]); },
        then(resolve: (value: Result) => unknown, reject?: (reason: unknown) => unknown) {
          return Promise.resolve(results[table]).then(resolve, reject);
        },
      };
      return query;
    },
  } as unknown as SupabaseClient;
}

const user = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' } as User;
const success = (data: unknown): Result => ({ data, error: null });
const failure = (): Result => ({ data: null, error: new Error('database unavailable') });

describe('contexto SSR de autorización', () => {
  it('deja una cuenta sin perfil en estado pendiente', async () => {
    const context = await resolveAuthorizationContext(clientFor({ profiles: success(null) }), user, null);
    expect(context.status).toBe('pending');
    expect(context.platformRoles).toEqual([]);
    expect(context.memberships).toEqual([]);
  });

  it('falla cerrado ante tablas ausentes o errores de consulta', async () => {
    const profileError = await resolveAuthorizationContext(clientFor({ profiles: failure() }), user, null);
    expect(profileError.status).toBe('unavailable');

    const membershipError = await resolveAuthorizationContext(clientFor({
      profiles: success({ id: user.id, status: 'active' }),
      platform_roles: success([]),
      store_memberships: failure(),
    }), user, null);
    expect(membershipError.status).toBe('unavailable');
    expect(membershipError.selectedStoreRole).toBeNull();
  });

  it('deniega perfiles inactivos sin consultar membresías', async () => {
    const client = clientFor({ profiles: success({ id: user.id, status: 'inactive' }) });
    const context = await resolveAuthorizationContext(client, user, null);
    expect(context.status).toBe('inactive');
    expect(context.platformRoles).toEqual([]);
    expect(context.memberships).toEqual([]);
  });

  it('reconoce y deniega privilegios globales inactivos', async () => {
    const context = await resolveAuthorizationContext(clientFor({
      profiles: success({ id: user.id, status: 'active' }),
      platform_roles: success([{ role: 'super_admin', status: 'inactive' }]),
      store_memberships: success([]),
    }), user, null);
    expect(context.status).toBe('inactive');
    expect(context.platformRoles).toEqual([]);
  });

  it('resuelve Super Admin activo sin convertirlo en Store Admin ni Customer', async () => {
    const context = await resolveAuthorizationContext(clientFor({
      profiles: success({ id: user.id, status: 'active' }),
      platform_roles: success([{ role: 'super_admin', status: 'active' }]),
      store_memberships: success([]),
    }), user, null);

    expect(context.status).toBe('ready');
    expect(context.platformRoles).toEqual(['super_admin']);
    expect(context.memberships).toEqual([]);
    expect(context.selectedStoreId).toBeNull();
    expect(canAccessPlatformAdmin(context)).toBe(true);
    expect(canAccessStore(context)).toBe(false);
    expect(canAccessCustomerPortal(context)).toBe(false);
  });

  it('excluye membresías y establecimientos inactivos', async () => {
    const context = await resolveAuthorizationContext(clientFor({
      profiles: success({ id: user.id, status: 'active' }),
      platform_roles: success([]),
      store_memberships: success([
        { store_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', role: 'store_admin', status: 'inactive' },
        { store_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', role: 'customer', status: 'active' },
      ]),
      stores: success([{ id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', name: 'C', slug: 'c', status: 'inactive' }]),
    }), user, null);
    expect(context.status).toBe('inactive');
    expect(context.memberships).toEqual([]);
    expect(context.selectedStoreId).toBeNull();
  });

  it('selecciona solo una membresía cargada por RLS y valida IDs solicitados', async () => {
    const client = clientFor({
      profiles: success({ id: user.id, status: 'active' }),
      platform_roles: success([]),
      store_memberships: success([
        { store_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', role: 'store_admin', status: 'active' },
        { store_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', role: 'customer', status: 'active' },
      ]),
      stores: success([
        { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', name: 'B', slug: 'b', status: 'active' },
        { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', name: 'C', slug: 'c', status: 'active' },
      ]),
    });
    const unauthorized = await resolveAuthorizationContext(client, user, 'dddddddd-dddd-4ddd-8ddd-dddddddddddd');
    expect(unauthorized.status).toBe('ready');
    expect(unauthorized.selectedStoreId).toBeNull();
    expect(unauthorized.selectedStoreRole).toBeNull();

    const selected = await resolveAuthorizationContext(client, user, 'cccccccc-cccc-4ccc-8ccc-cccccccccccc');
    expect(selected.selectedStoreId).toBe('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
    expect(selected.selectedStoreRole).toBe('customer');
  });
});
