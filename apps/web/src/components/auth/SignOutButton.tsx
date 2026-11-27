import { useState } from 'react';
import { actions } from 'astro:actions';
import { LoaderCircle, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function SignOutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function signOut() {
    if (pending) return;
    setPending(true);
    setError(false);
    try {
      const result = await actions.signOut();
      if (result.error) setError(true);
      else window.location.assign('/login');
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return <div className="grid justify-items-end gap-2">
    <Button type="button" variant="outline" onClick={signOut} disabled={pending}>
      {pending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <LogOut aria-hidden="true" />}
      {pending ? 'Cerrando sesión…' : 'Cerrar sesión'}
    </Button>
    {error && <p role="alert" className="text-sm text-destructive">No se pudo cerrar la sesión. Inténtalo nuevamente.</p>}
  </div>;
}
