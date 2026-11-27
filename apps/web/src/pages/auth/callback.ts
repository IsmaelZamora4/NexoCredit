import type { APIRoute } from 'astro';
import { authFailureDestination } from '@/lib/auth-routes';

export const GET: APIRoute = async ({ request, locals, redirect }) => {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  if (!code || code.length > 4096 || url.searchParams.has('next')) {
    return redirect(authFailureDestination(), 303);
  }

  try {
    const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
    return redirect(error ? authFailureDestination() : '/app', 303);
  } catch {
    return redirect(authFailureDestination(), 303);
  }
};
