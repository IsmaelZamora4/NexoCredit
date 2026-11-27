import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/runtime-env', () => ({ runtimeEnv: {} }));
vi.mock('astro:env/server', () => ({
  getSecret: (key: string) => process.env[key],
}), { virtual: true });

import { createFinancialAdminClient } from './admin';

afterEach(() => vi.unstubAllEnvs());

describe('createFinancialAdminClient', () => {
  it('lee SUPABASE_SECRET_KEY de Astro SSR y acepta el prefijo sb_secret_', () => {
    vi.stubEnv('PUBLIC_SUPABASE_URL', 'https://test-project.supabase.co');
    vi.stubEnv('PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test-key');
    vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_test-key');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');

    const client = createFinancialAdminClient();

    expect(client.auth.admin.listUsers).toBeTypeOf('function');
  });
});
