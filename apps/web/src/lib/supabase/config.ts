const developmentOrigin = 'http://localhost:4321';

export type SupabaseEnvironment = {
  url: string;
  publishableKey: string;
};

export function parseSupabaseEnvironment(
  urlValue: string | undefined,
  keyValue: string | undefined,
): SupabaseEnvironment {
  if (!urlValue || !keyValue) {
    throw new Error('Falta configurar Supabase en el entorno del servidor.');
  }

  let url: URL;
  try {
    url = new URL(urlValue);
  } catch {
    throw new Error('La URL de Supabase no tiene un formato válido.');
  }

  if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co')) {
    throw new Error('La URL de Supabase debe usar HTTPS y un dominio supabase.co.');
  }

  if (!keyValue.startsWith('sb_publishable_')) {
    throw new Error('La clave de Supabase debe ser una publishable key.');
  }

  return { url: url.origin, publishableKey: keyValue };
}

export function getSupabaseEnvironment(): SupabaseEnvironment {
  return parseSupabaseEnvironment(
    import.meta.env.PUBLIC_SUPABASE_URL,
    import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export function getAppOrigin(): string {
  const configuredOrigin = import.meta.env.PUBLIC_APP_URL;
  return parseAppOrigin(configuredOrigin, import.meta.env.DEV);
}

export function parseAppOrigin(value: string | undefined, isDevelopment: boolean): string {
  if (!value && isDevelopment) return developmentOrigin;
  if (!value) throw new Error('PUBLIC_APP_URL es obligatorio fuera de desarrollo.');

  const url = new URL(value);
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.origin !== value.replace(/\/$/, '') || (!local && url.protocol !== 'https:')) {
    throw new Error('PUBLIC_APP_URL debe ser un origen HTTPS válido.');
  }

  return url.origin;
}

export function shouldUseSecureCookies(requestUrl: string, isProduction: boolean): boolean {
  const url = new URL(requestUrl);
  const localHost = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '::1';
  return url.protocol === 'https:' || (isProduction && !localHost);
}
