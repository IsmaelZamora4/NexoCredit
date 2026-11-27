import type { APIRoute } from 'astro';
import { authFailureDestination, confirmationDestination, isConfirmationType } from '@/lib/auth-routes';
import { shouldUseSecureCookies } from '@/lib/supabase/config';

export const GET: APIRoute = async ({ request, locals, cookies, redirect }) => {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  if (!tokenHash || tokenHash.length > 512 || !isConfirmationType(type)) {
    return redirect(authFailureDestination(), 303);
  }

  let userId: string;
  try {
    const { data, error } = await locals.supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error || !data.user) return redirect(authFailureDestination(), 303);
    userId = data.user.id;
  } catch {
    return redirect(authFailureDestination(), 303);
  }

  const cookieName = type === 'recovery' ? 'nexocredit-recovery' : 'nexocredit-invitation';
  cookies.set(cookieName, userId, {
    path: '/',
    maxAge: 900,
    httpOnly: true,
    secure: shouldUseSecureCookies(request.url, import.meta.env.PROD),
    sameSite: 'lax',
  });

  return redirect(confirmationDestination(type), 303);
};
