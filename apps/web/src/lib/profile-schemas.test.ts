import { describe, expect, it } from 'vitest';
import { updateProfileEmailSchema, updateProfileNameSchema, updateProfilePasswordSchema } from './profile-schemas';

describe('validación del perfil', () => {
  it('normaliza nombre y correo', () => {
    expect(updateProfileNameSchema.parse({ fullName: '  Ana Rojas  ' }).fullName).toBe('Ana Rojas');
    expect(updateProfileEmailSchema.parse({ email: ' ANA@EXAMPLE.PE ' }).email).toBe('ana@example.pe');
  });

  it('rechaza nombres y correos inválidos', () => {
    expect(updateProfileNameSchema.safeParse({ fullName: ' ' }).success).toBe(false);
    expect(updateProfileNameSchema.safeParse({ fullName: 'x'.repeat(161) }).success).toBe(false);
    expect(updateProfileEmailSchema.safeParse({ email: 'ana@' }).success).toBe(false);
  });

  it('exige contraseña larga y confirmación coincidente', () => {
    expect(updateProfilePasswordSchema.safeParse({ password: 'Larga12345678', confirmPassword: 'Larga12345678' }).success).toBe(true);
    expect(updateProfilePasswordSchema.safeParse({ password: 'corta', confirmPassword: 'corta' }).success).toBe(false);
    expect(updateProfilePasswordSchema.safeParse({ password: 'Larga12345678', confirmPassword: 'Distinta123456' }).success).toBe(false);
  });
});
