import { z } from 'zod';

const email = z.string().trim().max(254, 'El correo no puede superar 254 caracteres.').toLowerCase().pipe(
  z.email({ error: 'Ingresa un correo electrónico válido.' }),
);

const password = z
  .string()
  .min(12, 'Usa al menos 12 caracteres.')
  .max(128, 'Usa como máximo 128 caracteres.');

const matchingPasswords = <T extends { password: string; confirmPassword: string }>(schema: z.ZodType<T>) =>
  schema.refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Las contraseñas no coinciden.',
  });

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Ingresa tu contraseña.').max(128, 'La contraseña supera el máximo permitido.'),
});

export const registerSchema = matchingPasswords(z.object({
  fullName: z.string().trim().min(2, 'Ingresa tu nombre completo.').max(100, 'El nombre no puede superar 100 caracteres.'),
  email,
  password,
  confirmPassword: z.string().min(1, 'Confirma tu contraseña.').max(128, 'La contraseña supera el máximo permitido.'),
}).strict());

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = matchingPasswords(z.object({
  password,
  confirmPassword: z.string().min(1, 'Confirma tu nueva contraseña.').max(128, 'La contraseña supera el máximo permitido.'),
}));

export const activateAccountSchema = matchingPasswords(z.object({
  name: z.string().trim().min(2, 'Ingresa tu nombre.').max(100, 'El nombre no puede superar 100 caracteres.'),
  password,
  confirmPassword: z.string().min(1, 'Confirma tu contraseña.').max(128, 'La contraseña supera el máximo permitido.'),
}));

export const requestAccessSchema = z.object({
  fullName: z.string().trim().min(2, 'Ingresa tu nombre completo.').max(100, 'El nombre no puede superar 100 caracteres.'),
  businessName: z.string().trim().min(2, 'Ingresa el nombre de tu establecimiento.').max(120, 'El nombre no puede superar 120 caracteres.'),
  email,
  phone: z.string().trim().max(25, 'El teléfono no puede superar 25 caracteres.').refine((value) => {
    if (!value) return true;
    const digits = value.replace(/\D/g, '');
    return /^[+\d\s().-]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
  }, 'Ingresa un teléfono válido o deja el campo vacío.'),
  businessType: z.enum(['bodega-tienda', 'ferreteria', 'moda-calzado', 'alimentos-bebidas', 'servicios', 'otro'], {
    error: 'Selecciona el tipo de negocio.',
  }),
});

export const passwordRequirementsState = (value: string) => ({
  minimumLength: value.length >= 12,
  maximumLength: value.length <= 128,
});

export type PasswordRequirementState = ReturnType<typeof passwordRequirementsState>;
export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
export type ActivateAccountValues = z.infer<typeof activateAccountSchema>;
export type RequestAccessValues = z.infer<typeof requestAccessSchema>;
