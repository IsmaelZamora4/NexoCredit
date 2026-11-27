import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { AstroCookies } from 'astro';
import { getSupabaseEnvironment, shouldUseSecureCookies } from './config';

type AstroCookieSettings = Parameters<AstroCookies['set']>[2];

function parseCookieHeader(header: string | null): Map<string, string> {
  const cookies = new Map<string, string>();
  for (const part of header?.split(';') ?? []) {
    const separator = part.indexOf('=');
    if (separator < 1) continue;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    try {
      cookies.set(name, decodeURIComponent(value));
    } catch {
      cookies.set(name, value);
    }
  }
  return cookies;
}

function toAstroCookieOptions(options: CookieOptions): AstroCookieSettings {
  return {
    path: options.path,
    domain: options.domain,
    expires: options.expires,
    maxAge: options.maxAge,
    httpOnly: true,
    secure: options.secure,
    sameSite: options.sameSite === true ? 'strict' : options.sameSite,
  };
}

export function createSupabaseServerClient(request: Request, cookies: AstroCookies, responseHeaders: Headers) {
  const values = parseCookieHeader(request.headers.get('cookie'));
  const supabaseEnvironment = getSupabaseEnvironment();
  const secureCookies = shouldUseSecureCookies(request.url, import.meta.env.PROD);

  return createServerClient(supabaseEnvironment.url, supabaseEnvironment.publishableKey, {
    auth: {
      flowType: 'pkce',
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: true,
    },
    cookieOptions: {
      path: '/',
      sameSite: 'lax',
      secure: secureCookies,
      httpOnly: true,
    },
    cookies: {
      getAll() {
        return [...values].map(([name, value]) => ({ name, value }));
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value, options } of cookiesToSet) {
          values.set(name, value);
          cookies.set(name, value, toAstroCookieOptions(options));
        }
        for (const [name, value] of Object.entries(headers)) {
          responseHeaders.set(name, value);
        }
      },
    },
  });
}
