import { ActionError, defineAction } from 'astro:actions';
import { z } from 'astro/zod';
import { canAccessPlatformAdmin, canAccessStore } from '@/lib/auth/permissions';
import { resolveAuthorizationContext } from '@/lib/auth/context';
import { createFinancialAdminClient } from '@/lib/supabase/admin';
import { getAppOrigin } from '@/lib/supabase/config';
import { createAuthConfirmationUrl, storeAdminAccessLinkType } from '@/lib/auth-routes';
import {
  claimCustomerLinkSchema,
  createStoreActionSchema,
  customerActionSchema,
  customerLinkActionSchema,
  customerStatusActionSchema,
  customerUpdateActionSchema,
  productActionSchema,
  productStatusActionSchema,
  productUpdateActionSchema,
  storeUpdateSchema,
} from '@/lib/business-schemas';

const imageFile = z.instanceof(File)
  .refine((file) => file.size > 0 && file.size <= 5 * 1024 * 1024, 'La imagen debe pesar hasta 5 MB.')
  .refine((file) => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type), 'Usa una imagen JPG, PNG o WebP.');

const imagePath = z.string().max(512).nullable().optional();
const createProductInput = productActionSchema.extend({ image_path: imagePath });
const updateProductInput = productUpdateActionSchema.extend({
  image_path: imagePath,
  remove_image: z.boolean().optional().default(false),
});

const forbidden = () => new ActionError({ code: 'FORBIDDEN', message: 'No tienes permiso para realizar esta operación.' });
const invitationFailure = () => new ActionError({ code: 'BAD_REQUEST', message: 'No se pudo provisionar la cuenta. Verifica que el correo no pertenezca ya a Auth y revisa la configuración de Supabase.' });
const databaseFailure = (message: string, code?: string) => new ActionError({
  code: 'INTERNAL_SERVER_ERROR',
  message: code === '23505' ? 'Ya existe un registro con ese identificador.' : message,
});

async function requireUser(supabase: Parameters<typeof resolveAuthorizationContext>[0]) {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Inicia sesión para continuar.' });
  return data.user;
}

async function requirePlatformAdmin(supabase: Parameters<typeof resolveAuthorizationContext>[0]) {
  const user = await requireUser(supabase);
  const authorization = await resolveAuthorizationContext(supabase, user, null);
  if (!canAccessPlatformAdmin(authorization)) throw forbidden();
}

async function requireStoreAdmin(
  supabase: Parameters<typeof resolveAuthorizationContext>[0],
  storeId: string,
) {
  const user = await requireUser(supabase);
  const authorization = await resolveAuthorizationContext(supabase, user, storeId);
  if (!canAccessStore(authorization) || authorization.selectedStoreId !== storeId) throw forbidden();
}

async function findAuthUserByEmail(email: string) {
  const admin = createFinancialAdminClient();
  const perPage = 1000;
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se pudieron buscar cuentas registradas.' });
    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email);
    if (user) return user;
    if (data.users.length < perPage) return null;
  }
  throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'La búsqueda superó el límite de cuentas. Contacta al soporte del proyecto.' });
}

async function generateManualInvite(email: string) {
  try {
    const { data, error } = await createFinancialAdminClient().auth.admin.generateLink({
      type: 'invite', email,
      options: { redirectTo: `${getAppOrigin()}/auth/confirm?type=invite` },
    });
    if (error || !data.user?.id || !data.properties?.hashed_token) throw invitationFailure();
    return {
      userId: data.user.id,
      inviteUrl: createAuthConfirmationUrl(getAppOrigin(), data.properties.hashed_token, 'invite'),
    };
  } catch (error) {
    if (error instanceof ActionError) throw error;
    throw invitationFailure();
  }
}

function extensionForMimeType(mimeType: string): string {
  if (mimeType === 'image/jpeg') return 'jpg';
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  throw new ActionError({ code: 'BAD_REQUEST', message: 'Usa una imagen JPG, PNG o WebP.' });
}

async function validateImageSignature(file: File): Promise<void> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  const valid = file.type === 'image/jpeg'
    ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    : file.type === 'image/png'
      ? bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte)
      : file.type === 'image/webp' && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
  if (!valid) throw new ActionError({ code: 'BAD_REQUEST', message: 'El contenido del archivo no coincide con una imagen permitida.' });
}

async function uploadImage(supabase: Parameters<typeof resolveAuthorizationContext>[0], storeId: string, file: File) {
  await validateImageSignature(file);
  const path = `${storeId}/products/${crypto.randomUUID()}.${extensionForMimeType(file.type)}`;
  const { data, error } = await supabase.storage.from('nexocredit-catalog').upload(path, file, {
    contentType: file.type,
    upsert: false,
    cacheControl: '3600',
  });
  if (error) {
    const status = 'status' in error && typeof error.status === 'number' ? error.status : undefined;
    const statusCode = 'statusCode' in error && typeof error.statusCode === 'string' ? error.statusCode : undefined;
    const errorCode = 'code' in error && typeof error.code === 'string' ? error.code : undefined;
    console.error('[catalog-image-upload] Supabase Storage rechazó la carga.', {
      errorName: error.name,
      code: errorCode,
      status,
      statusCode,
      message: error.message,
    });

    if (status === 403 || statusCode === '403') {
      throw new ActionError({ code: 'FORBIDDEN', message: 'Supabase Storage denegó la carga. Verifica el bucket y las políticas de acceso del establecimiento.' });
    }
    if (status === 404 || statusCode === '404') {
      throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'No se encontró el almacenamiento del catálogo. Verifica el bucket nexocredit-catalog en Supabase.' });
    }
    if (status === 413 || statusCode === '413') {
      throw new ActionError({ code: 'BAD_REQUEST', message: 'Supabase rechazó el tamaño de la imagen. Usa un archivo menor de 5 MB.' });
    }
    throw databaseFailure('No se pudo guardar la imagen. Revisa los registros de Storage en Supabase e inténtalo nuevamente.');
  }
  return data.path;
}

function assertStoreImagePath(storeId: string, path: string | null | undefined): void {
  if (path && (!path.startsWith(`${storeId}/products/`) || !/^[0-9a-f-]{36}\/products\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path))) {
    throw new ActionError({ code: 'BAD_REQUEST', message: 'La imagen seleccionada no pertenece al establecimiento.' });
  }
}

async function removeImage(supabase: Parameters<typeof resolveAuthorizationContext>[0], path: string) {
  const { error } = await supabase.storage.from('nexocredit-catalog').remove([path]);
  return !error;
}

export const businessActions = {
  createStore: defineAction({
    input: createStoreActionSchema,
    handler: async ({ name, slug, legal_name, tax_id }, context) => {
      await requirePlatformAdmin(context.locals.supabase);
      const { data, error } = await context.locals.supabase.rpc('create_store', {
        p_name: name,
        p_slug: slug,
        p_legal_name: legal_name,
        p_tax_id: tax_id,
      });
      if (error) throw databaseFailure('No se pudo crear el establecimiento.', error.code);
      return { id: data as string };
    },
  }),

  updateStore: defineAction({
    input: storeUpdateSchema,
    handler: async ({ store_id, name, slug, legal_name, tax_id, status }, context) => {
      await requirePlatformAdmin(context.locals.supabase);
      const { error } = await context.locals.supabase.rpc('update_store', {
        p_store_id: store_id,
        p_name: name,
        p_slug: slug,
        p_legal_name: legal_name,
        p_tax_id: tax_id,
        p_status: status,
      });
      if (error) throw databaseFailure('No se pudo actualizar el establecimiento.', error.code);
      return { success: true };
    },
  }),

  setStoreAdmin: defineAction({
    input: z.object({ store_id: z.uuid(), user_id: z.uuid(), status: z.enum(['active', 'inactive']) }),
    handler: async ({ store_id, user_id, status }, context) => {
      await requirePlatformAdmin(context.locals.supabase);
      const { error } = await context.locals.supabase.rpc('set_store_membership', {
        p_store_id: store_id,
        p_user_id: user_id,
        p_role: 'store_admin',
        p_status: status,
      });
      if (error) throw databaseFailure('No se pudo actualizar el administrador del establecimiento.', error.code);
      return { success: true };
    },
  }),

  linkRegisteredStoreAdmin: defineAction({
    input: z.object({ store_id: z.uuid(), email: z.string().trim().max(254).pipe(z.email()).transform((value) => value.toLowerCase()) }),
    handler: async ({ store_id, email }, context) => {
      await requirePlatformAdmin(context.locals.supabase);
      const { data: store, error: storeError } = await context.locals.supabase.from('stores')
        .select('id,status').eq('id', store_id).maybeSingle();
      if (storeError || !store || store.status !== 'active') {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'El establecimiento debe existir y estar activo.' });
      }
      const authUser = await findAuthUserByEmail(email);
      if (!authUser) {
        throw new ActionError({ code: 'NOT_FOUND', message: 'No encontramos una cuenta con ese correo. La persona debe registrarse primero.' });
      }
      if (!authUser.email_confirmed_at) {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'La persona debe confirmar su correo antes de recibir permisos de administrador.' });
      }

      const [{ data: profile, error: profileError }, { data: membership, error: membershipError }] = await Promise.all([
        context.locals.supabase.from('profiles').select('id,full_name,status').eq('id', authUser.id).maybeSingle(),
        context.locals.supabase.from('store_memberships').select('role,status').eq('store_id', store_id).eq('user_id', authUser.id).maybeSingle(),
      ]);
      if (profileError || !profile || profile.status !== 'active') {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'La cuenta no tiene un perfil activo disponible.' });
      }
      if (membershipError || (membership && membership.role !== 'store_admin')) {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'La cuenta ya está vinculada a otra función en este establecimiento.' });
      }

      const { error } = await context.locals.supabase.rpc('set_store_membership', {
        p_store_id: store_id,
        p_user_id: authUser.id,
        p_role: 'store_admin',
        p_status: 'active',
      });
      if (error) throw databaseFailure('No se pudo vincular la cuenta al establecimiento.', error.code);
      return { user_id: authUser.id, full_name: profile.full_name, email: authUser.email };
    },
  }),

  provisionStoreAdmin: defineAction({
    input: z.object({ store_id: z.uuid(), email: z.email().max(254) }),
    handler: async ({ store_id, email }, context) => {
      await requirePlatformAdmin(context.locals.supabase);
      const { data: store, error: storeError } = await context.locals.supabase.from('stores')
        .select('id,status').eq('id', store_id).maybeSingle();
      if (storeError || !store || store.status !== 'active') throw new ActionError({ code: 'BAD_REQUEST', message: 'El establecimiento debe existir y estar activo.' });
      const invitation = await generateManualInvite(email.trim().toLowerCase());
      const { error } = await context.locals.supabase.rpc('set_store_membership', {
        p_store_id: store_id, p_user_id: invitation.userId, p_role: 'store_admin', p_status: 'active',
      });
      if (error) throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: 'Se creó una cuenta Auth, pero no se asignó la membresía. Resuelve la membresía desde Establecimientos y vuelve a generar el enlace.' });
      return { inviteUrl: invitation.inviteUrl };
    },
  }),

  generateStoreAdminAccessLink: defineAction({
    input: z.object({ store_id: z.uuid(), user_id: z.uuid() }),
    handler: async ({ store_id, user_id }, context) => {
      await requirePlatformAdmin(context.locals.supabase);
      const { data: membership, error: membershipError } = await context.locals.supabase
        .from('store_memberships')
        .select('role,status')
        .eq('store_id', store_id)
        .eq('user_id', user_id)
        .maybeSingle();
      if (membershipError || !membership || membership.role !== 'store_admin' || membership.status !== 'active') {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'La membresía activa de administrador no está disponible.' });
      }

      const admin = createFinancialAdminClient();
      const { data: userData, error: userError } = await admin.auth.admin.getUserById(user_id);
      const user = userData.user;
      if (userError || !user?.email) {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'No se encontró la cuenta Auth asociada a esta membresía.' });
      }
      const linkType = storeAdminAccessLinkType(user.email_confirmed_at ?? null);
      const { data, error } = await admin.auth.admin.generateLink({
        type: linkType,
        email: user.email,
        options: { redirectTo: `${getAppOrigin()}/auth/confirm?type=${linkType}` },
      });
      if (error || data.user?.id !== user_id || !data.properties?.hashed_token) {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'No se pudo generar el enlace seguro para la cuenta existente. No se creó una cuenta nueva.' });
      }
      return {
        linkType,
        accessUrl: createAuthConfirmationUrl(getAppOrigin(), data.properties.hashed_token, linkType),
      };
    },
  }),

  createCustomer: defineAction({
    input: customerActionSchema,
    handler: async ({ store_id, ...customer }, context) => {
      await requireStoreAdmin(context.locals.supabase, store_id);
      const { data, error } = await context.locals.supabase.from('customers')
        .insert({ ...customer, store_id }).select('id').single();
      if (error) throw databaseFailure('No se pudo registrar al cliente.', error.code);
      return { id: data.id };
    },
  }),

  updateCustomer: defineAction({
    input: customerUpdateActionSchema,
    handler: async ({ store_id, customer_id, ...customer }, context) => {
      await requireStoreAdmin(context.locals.supabase, store_id);
      const user = await requireUser(context.locals.supabase);
      const { data, error } = await createFinancialAdminClient().rpc('update_customer_credit_terms', {
        p_actor_id: user.id, p_store_id: store_id, p_customer_id: customer_id, p_payload: customer,
      });
      if (error || !data) throw databaseFailure('No se pudo actualizar al cliente.', error?.code);
      return { id: data as string };
    },
  }),

  setCustomerStatus: defineAction({
    input: customerStatusActionSchema,
    handler: async ({ store_id, customer_id, status }, context) => {
      await requireStoreAdmin(context.locals.supabase, store_id);
      const user = await requireUser(context.locals.supabase);
      const { data, error } = await createFinancialAdminClient().rpc('set_customer_credit_status', {
        p_actor_id: user.id, p_store_id: store_id, p_customer_id: customer_id, p_status: status,
      });
      if (error || !data) throw databaseFailure('No se pudo actualizar el estado del cliente.', error?.code);
      return { success: true };
    },
  }),

  createCustomerLinkToken: defineAction({
    input: customerLinkActionSchema,
    handler: async ({ store_id, customer_id }, context) => {
      await requireStoreAdmin(context.locals.supabase, store_id);
      const { data, error } = await context.locals.supabase.rpc('create_customer_link_token', { p_customer_id: customer_id });
      const result = Array.isArray(data) ? data[0] : data;
      if (error || !result) throw databaseFailure('No se pudo generar el código. Verifica el estado del cliente.');
      return { token: result.token as string, expiresAt: result.expires_at as string };
    },
  }),

  provisionCustomerAccount: defineAction({
    input: customerLinkActionSchema,
    handler: async ({ store_id, customer_id }, context) => {
      await requireStoreAdmin(context.locals.supabase, store_id);
      const { data: customer, error: readError } = await context.locals.supabase.from('customers')
        .select('email,status').eq('id', customer_id).eq('store_id', store_id).maybeSingle();
      if (readError || !customer || customer.status !== 'active' || !customer.email) {
        throw new ActionError({ code: 'BAD_REQUEST', message: 'La ficha debe estar activa y tener un correo de contacto.' });
      }
      const { data: linked, error: linkError } = await context.locals.supabase.from('customer_auth_links')
        .select('customer_id').eq('store_id', store_id).eq('customer_id', customer_id).maybeSingle();
      if (linkError || linked) throw new ActionError({ code: 'BAD_REQUEST', message: 'La ficha ya tiene cuenta vinculada o no está disponible.' });
      const { data: codeData, error: codeError } = await context.locals.supabase.rpc('create_customer_link_token', { p_customer_id: customer_id });
      const code = Array.isArray(codeData) ? codeData[0] : codeData;
      if (codeError || !code) throw new ActionError({ code: 'BAD_REQUEST', message: 'No se pudo crear el código de vinculación.' });
      const invitation = await generateManualInvite(customer.email.trim().toLowerCase());
      return { inviteUrl: invitation.inviteUrl, linkCode: code.token as string, expiresAt: code.expires_at as string };
    },
  }),

  uploadCatalogImage: defineAction({
    accept: 'form',
    input: z.object({ store_id: z.uuid(), image: imageFile }),
    handler: async ({ store_id, image }, context) => {
      await requireStoreAdmin(context.locals.supabase, store_id);
      return { path: await uploadImage(context.locals.supabase, store_id, image) };
    },
  }),

  claimCustomerLink: defineAction({
    input: claimCustomerLinkSchema,
    handler: async ({ token }, context) => {
      await requireUser(context.locals.supabase);
      const { error } = await context.locals.supabase.rpc('claim_customer_link', { p_token: token });
      if (error) throw new ActionError({ code: 'BAD_REQUEST', message: 'El código no es válido, venció o ya fue usado.' });
      return { success: true };
    },
  }),

  createCatalogItem: defineAction({
    input: createProductInput,
    handler: async ({ store_id, image_path, ...item }, context) => {
      await requireStoreAdmin(context.locals.supabase, store_id);
      const supabase = context.locals.supabase;
      assertStoreImagePath(store_id, image_path);
      const { data, error } = await supabase.from('catalog_items')
        .insert({ ...item, store_id, image_path: image_path ?? null }).select('id').single();
      if (error) {
        if (image_path) await removeImage(supabase, image_path);
        throw databaseFailure('No se pudo guardar el artículo.', error.code);
      }
      return { id: data.id };
    },
  }),

  updateCatalogItem: defineAction({
    input: updateProductInput,
    handler: async ({ store_id, product_id, image_path, remove_image, ...item }, context) => {
      await requireStoreAdmin(context.locals.supabase, store_id);
      const supabase = context.locals.supabase;
      assertStoreImagePath(store_id, image_path);
      const { data: current, error: readError } = await supabase.from('catalog_items')
        .select('image_path').eq('id', product_id).eq('store_id', store_id).maybeSingle();
      if (readError || !current) throw databaseFailure('No se encontró el artículo.', readError?.code);

      const nextImagePath = image_path ?? (remove_image ? null : current.image_path);
      const { data, error } = await supabase.from('catalog_items')
        .update({ ...item, image_path: nextImagePath })
        .eq('id', product_id).eq('store_id', store_id).select('id').maybeSingle();
      if (error || !data) {
        if (image_path) await removeImage(supabase, image_path);
        throw databaseFailure('No se pudo actualizar el artículo.', error?.code);
      }

      const oldImagePath = current.image_path as string | null;
      const cleanupPending = Boolean(oldImagePath && oldImagePath !== nextImagePath && !(await removeImage(supabase, oldImagePath)));
      return { id: data.id, cleanupPending };
    },
  }),

  setCatalogItemStatus: defineAction({
    input: productStatusActionSchema,
    handler: async ({ store_id, product_id, status }, context) => {
      await requireStoreAdmin(context.locals.supabase, store_id);
      const { data, error } = await context.locals.supabase.from('catalog_items')
        .update({ status }).eq('id', product_id).eq('store_id', store_id).select('id').maybeSingle();
      if (error || !data) throw databaseFailure('No se pudo actualizar el estado del artículo.', error?.code);
      return { success: true };
    },
  }),
};
