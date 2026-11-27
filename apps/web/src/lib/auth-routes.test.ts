import { describe, expect, it } from 'vitest';
import { authFailureDestination, confirmationDestination, createAuthConfirmationUrl, invalidCredentialsMessage, isConfirmationType, isProtectedPath, isSameOriginMutation, storeAdminAccessLinkType } from './auth-routes';

describe('rutas de autenticación', () => {
  it('acepta solo los flujos de recuperación e invitación', () => {
    expect(isConfirmationType('recovery')).toBe(true);
    expect(isConfirmationType('invite')).toBe(true);
    expect(isConfirmationType('signup')).toBe(false);
    expect(isConfirmationType('https://sitio-malicioso.pe')).toBe(false);
    expect(isConfirmationType(null)).toBe(false);
  });

  it('elige destinos internos fijos', () => {
    expect(confirmationDestination('recovery')).toBe('/reset-password');
    expect(confirmationDestination('invite')).toBe('/activate-account');
    expect(authFailureDestination()).toBe('/login?status=auth-error');
    expect(confirmationDestination('recovery')).not.toMatch(/^https?:/);
  });

  it('usa recuperación para cuentas confirmadas y activación para no confirmadas', () => {
    expect(storeAdminAccessLinkType('2026-11-25T12:00:00.000Z')).toBe('recovery');
    expect(storeAdminAccessLinkType(null)).toBe('invite');
  });

  it('envía el hash al callback SSR que valida token_hash', () => {
    const url = new URL(createAuthConfirmationUrl('http://localhost:4321', 'hash+/safe', 'recovery'));
    expect(url.pathname).toBe('/auth/confirm');
    expect(url.searchParams.get('token_hash')).toBe('hash+/safe');
    expect(url.searchParams.get('type')).toBe('recovery');
    expect(url.hash).toBe('');
  });

  it('protege solo la ruta de aplicación y devuelve error de login genérico', () => {
    expect(isProtectedPath('/app')).toBe(true);
    expect(isProtectedPath('/app/')).toBe(true);
    expect(isProtectedPath('/app-data')).toBe(false);
    expect(isProtectedPath('/login')).toBe(false);
    expect(invalidCredentialsMessage).not.toMatch(/correo existe|correo no existe/i);
  });

  it('solo permite mutaciones con Origin del mismo origen', () => {
    expect(isSameOriginMutation('http://localhost:4321/_actions/signIn', 'http://localhost:4321')).toBe(true);
    expect(isSameOriginMutation('https://nexocredit.example/_actions/signOut', 'https://nexocredit.example')).toBe(true);
    expect(isSameOriginMutation('http://localhost:4321/_actions/signIn', 'http://127.0.0.1:4321', true)).toBe(true);
    expect(isSameOriginMutation('http://localhost:4321/_actions/signIn', 'http://127.0.0.1:4321')).toBe(false);
    expect(isSameOriginMutation('http://localhost:4321/_actions/signIn', 'https://evil.example')).toBe(false);
    expect(isSameOriginMutation('http://localhost:4321/_actions/signIn', null)).toBe(false);
    expect(isSameOriginMutation('http://localhost:4321/_actions/signIn', 'not an origin')).toBe(false);
  });
});
