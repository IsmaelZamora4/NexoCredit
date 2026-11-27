import { defineMiddleware } from 'astro:middleware';
import { isProtectedPath, isSameOriginMutation } from '@/lib/auth-routes';
import { emptyAuthorizationContext, getRoleRouteRedirect } from '@/lib/auth/permissions';
import { resolveAuthorizationContext } from '@/lib/auth/context';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const onRequest = defineMiddleware(async (context, next) => {
  const responseHeaders = new Headers();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(context.request.method)
    && !isSameOriginMutation(context.request.url, context.request.headers.get('origin'), import.meta.env.DEV)) {
    responseHeaders.set('Cache-Control', 'private, no-store, max-age=0');
    return new Response(null, { status: 403, headers: responseHeaders });
  }

  const supabase = createSupabaseServerClient(context.request, context.cookies, responseHeaders);
  context.locals.supabase = supabase;
  context.locals.user = null;
  context.locals.authorization = emptyAuthorizationContext();

  try {
    const { data, error } = await supabase.auth.getUser();
    if (!error) {
      context.locals.user = data.user;
      if (data.user && isProtectedPath(context.url.pathname)) {
        context.locals.authorization = await resolveAuthorizationContext(
          supabase,
          data.user,
          context.url.searchParams.get('store'),
        );
      }
    }
  } catch {
    // Fail closed; never use an unverified session to authorize a route.
  }

  if (isProtectedPath(context.url.pathname) && !context.locals.user) {
    responseHeaders.set('Location', '/login');
    responseHeaders.set('Cache-Control', 'private, no-store, max-age=0');
    return new Response(null, { status: 303, headers: responseHeaders });
  }

  const roleRedirect = getRoleRouteRedirect(context.url.pathname, context.locals.authorization);
  if (roleRedirect) {
    responseHeaders.set('Location', roleRedirect);
    responseHeaders.set('Cache-Control', 'private, no-store, max-age=0');
    return new Response(null, { status: 303, headers: responseHeaders });
  }

  if (context.url.pathname === '/login' && context.locals.user) {
    responseHeaders.set('Location', '/app');
    responseHeaders.set('Cache-Control', 'private, no-store, max-age=0');
    return new Response(null, { status: 303, headers: responseHeaders });
  }

  const response = await next();
  responseHeaders.set('Cache-Control', 'private, no-store, max-age=0');
  for (const [name, value] of responseHeaders) response.headers.set(name, value);
  return response;
});
