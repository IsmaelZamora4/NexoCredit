import { describe, expect, it } from 'vitest';
import {
  activateAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  passwordRequirementsState,
  registerSchema,
  requestAccessSchema,
  resetPasswordSchema,
} from './auth-schemas';

describe('validación local de autenticación', () => {
  it('valida el registro con nombre, correo y contraseñas coincidentes', () => {
    const valid = { fullName: 'Ana Rojas', email: ' ANA@EXAMPLE.PE ', password: 'Larga1234567', confirmPassword: 'Larga1234567' };
    expect(registerSchema.parse(valid)).toEqual({ ...valid, email: 'ana@example.pe' });
    expect(registerSchema.safeParse({ ...valid, confirmPassword: 'Otra12345678' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, fullName: ' ' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: 'corta', confirmPassword: 'corta' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, role: 'super_admin' }).success).toBe(false);
  });

  it('requiere correo válido y contraseña en login', () => {
    expect(loginSchema.safeParse({ email: 'ana@nexo.pe', password: 'secreto' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'correo-inválido', password: '' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: '', password: 'secreto' }).success).toBe(false);
  });

  it('normaliza correo y valida recuperación', () => {
    expect(forgotPasswordSchema.parse({ email: ' ANA@EXAMPLE.PE ' }).email).toBe('ana@example.pe');
    expect(forgotPasswordSchema.safeParse({ email: 'ana@' }).success).toBe(false);
    expect(forgotPasswordSchema.safeParse({ email: '' }).success).toBe(false);
    expect(forgotPasswordSchema.safeParse({ email: `${'a'.repeat(245)}@example.pe` }).success).toBe(false);
  });

  it('valida requisitos de contraseña nueva', () => {
    expect(passwordRequirementsState('Larga1234567')).toEqual({ minimumLength: true, maximumLength: true });
    expect(passwordRequirementsState('corta')).toEqual({ minimumLength: false, maximumLength: true });
    expect(passwordRequirementsState('x'.repeat(129))).toEqual({ minimumLength: true, maximumLength: false });
    expect(resetPasswordSchema.safeParse({ password: 'Larga1234567', confirmPassword: 'Larga1234567' }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ password: 'Larga1234567', confirmPassword: 'Distinta12345' }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: 'corta', confirmPassword: 'corta' }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: 'x'.repeat(129), confirmPassword: 'x'.repeat(129) }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: '', confirmPassword: '' }).success).toBe(false);
  });

  it('requiere nombre en activación y confirma contraseña', () => {
    expect(activateAccountSchema.safeParse({ name: 'Ana Rojas', password: 'Larga1234567', confirmPassword: 'Larga1234567' }).success).toBe(true);
    expect(activateAccountSchema.safeParse({ name: '', password: 'Larga1234567', confirmPassword: 'Larga1234567' }).success).toBe(false);
  });

  it('valida datos comerciales, acepta teléfono vacío y rechaza teléfono mal formado', () => {
    const valid = { fullName: 'Ana Rojas', businessName: 'Bodega El Sol', email: 'ana@example.pe', phone: '', businessType: 'bodega-tienda' };
    expect(requestAccessSchema.safeParse(valid).success).toBe(true);
    expect(requestAccessSchema.safeParse({ ...valid, phone: 'abc' }).success).toBe(false);
    expect(requestAccessSchema.safeParse({ ...valid, businessName: '' }).success).toBe(false);
    expect(requestAccessSchema.safeParse({ ...valid, fullName: '', businessName: '', email: '', businessType: '' }).success).toBe(false);
  });
});
