import { runtimeEnv } from '@/lib/runtime-env';
import { createClient } from '@supabase/supabase-js';
import { getSecret } from 'astro:env/server';
import { getSupabaseEnvironment } from './config';

export function createFinancialAdminClient() {
  const secret = getSecret('SUPABASE_SECRET_KEY')
    ?? runtimeEnv.SUPABASE_SECRET_KEY
    ?? getSecret('SUPABASE_SERVICE_ROLE_KEY')
    ?? runtimeEnv.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) {
    throw new Error('Falta configurar la clave secreta de Supabase en el servidor.');
  }
  const { url } = getSupabaseEnvironment();
  return createClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
