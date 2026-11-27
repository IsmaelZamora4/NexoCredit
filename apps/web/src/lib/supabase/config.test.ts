import { describe, expect, it } from 'vitest';
import { parseAppOrigin, parseSupabaseEnvironment, shouldUseSecureCookies } from './config';

describe('configuración de entorno Supabase', () => {
  it('acepta solo URL HTTPS Supabase y clave publicable', () => {
    const config = parseSupabaseEnvironment('https://proyecto.supabase.co', 'sb_publishable_valor-de-prueba');
    expect(config).toEqual({ url: 'https://proyecto.supabase.co', publishableKey: 'sb_publishable_valor-de-prueba' });
    expect(() => parseSupabaseEnvironment(undefined, 'sb_publishable_x')).toThrow();
    expect(() => parseSupabaseEnvironment('https://proyecto.supabase.co', 'service_role_falsa')).toThrow();
    expect(() => parseSupabaseEnvironment('http://proyecto.supabase.co', 'sb_publishable_x')).toThrow();
    expect(() => parseSupabaseEnvironment('https://otro-dominio.example', 'sb_publishable_x')).toThrow();
  });

  it('usa origen localhost en desarrollo y exige HTTPS para producción', () => {
    expect(parseAppOrigin(undefined, true)).toBe('http://localhost:4321');
    expect(parseAppOrigin('https://nexocredit.example', false)).toBe('https://nexocredit.example');
    expect(() => parseAppOrigin(undefined, false)).toThrow();
    expect(() => parseAppOrigin('http://nexocredit.example', false)).toThrow();
    expect(() => parseAppOrigin('https://nexocredit.example/ruta', false)).toThrow();
  });

  it('requiere cookies seguras sobre HTTPS y conserva localhost en HTTP local', () => {
    expect(shouldUseSecureCookies('http://localhost:4321', true)).toBe(false);
    expect(shouldUseSecureCookies('http://127.0.0.1:4321', true)).toBe(false);
    expect(shouldUseSecureCookies('https://nexocredit.example', true)).toBe(true);
    expect(shouldUseSecureCookies('http://nexocredit.example', true)).toBe(true);
  });
});
