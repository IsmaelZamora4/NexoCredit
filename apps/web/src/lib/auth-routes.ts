export type ConfirmationType = 'recovery' | 'invite';

export function storeAdminAccessLinkType(emailConfirmedAt: string | null): ConfirmationType {
  return emailConfirmedAt ? 'recovery' : 'invite';
}

export function createAuthConfirmationUrl(appOrigin: string, tokenHash: string, type: ConfirmationType): string {
  const url = new URL('/auth/confirm', appOrigin);
  url.searchParams.set('token_hash', tokenHash);
  url.searchParams.set('type', type);
  return url.toString();
}

export function isConfirmationType(value: string | null): value is ConfirmationType {
  return value === 'recovery' || value === 'invite';
}

export function confirmationDestination(type: ConfirmationType): string {
  return type === 'recovery' ? '/reset-password' : '/activate-account';
}

export function authFailureDestination(): string {
  return '/login?status=auth-error';
}

export function isProtectedPath(pathname: string): boolean {
  return pathname === '/app' || pathname.startsWith('/app/');
}

export function isSameOriginMutation(requestUrl: string, origin: string | null, allowLocalhostAlias = false): boolean {
  if (!origin) return false;
  try {
    const request = new URL(requestUrl);
    const source = new URL(origin);
    if (source.origin === request.origin) return true;
    const loopbacks = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
    return allowLocalhostAlias
      && source.protocol === request.protocol
      && source.port === request.port
      && loopbacks.has(source.hostname)
      && loopbacks.has(request.hostname);
  } catch {
    return false;
  }
}

export const invalidCredentialsMessage = 'Correo o contraseña incorrectos. Verifica tus datos e inténtalo de nuevo.';
