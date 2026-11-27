import { z } from 'zod';

const email = z.string().trim().max(254, 'El correo no puede superar 254 caracteres.').toLowerCase().pipe(
  z.email({ error: 'Ingresa un correo electrónico válido.' }),
);

const password = z.string()
  .min(12, 'Usa al menos 12 caracteres.')
  .max(128, 'Usa como máximo 128 caracteres.');

export const updateProfileNameSchema = z.object({
  fullName: z.string().trim().min(2, 'Ingresa tu nombre completo.').max(160, 'El nombre no puede superar 160 caracteres.'),
}).strict();

export const updateProfileEmailSchema = z.object({ email }).strict();

export const updateProfilePasswordSchema = z.object({
  password,
  confirmPassword: z.string().min(1, 'Confirma tu nueva contraseña.').max(128, 'La contraseña supera el máximo permitido.'),
}).strict().refine((values) => values.password === values.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Las contraseñas no coinciden.',
});

export const profileAvatarSchema = z.object({
  avatar: z.instanceof(File)
    .refine((file) => file.size > 0 && file.size <= 5 * 1024 * 1024, 'La imagen debe pesar hasta 5 MB.')
    .refine((file) => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type), 'Usa una imagen JPG, PNG o WebP.'),
});

export type UpdateProfileNameInput = z.infer<typeof updateProfileNameSchema>;
export type UpdateProfileEmailInput = z.infer<typeof updateProfileEmailSchema>;
export type UpdateProfilePasswordInput = z.infer<typeof updateProfilePasswordSchema>;
