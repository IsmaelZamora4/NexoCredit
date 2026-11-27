/// <reference types="astro/client" />

import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { AuthorizationContext } from '@/lib/auth/permissions';

declare global {
  interface ImportMetaEnv {
    readonly FINANCIAL_API_URL?: string;
  }
}

declare global {
  namespace App {
    interface Locals {
      supabase: SupabaseClient;
      user: User | null;
      authorization: AuthorizationContext;
    }
  }
}
