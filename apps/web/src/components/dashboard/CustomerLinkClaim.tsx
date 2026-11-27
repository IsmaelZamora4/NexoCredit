import { useState, type SubmitEvent } from 'react';
import { actions } from 'astro:actions';
import { LoaderCircle, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { announceNotificationChange } from '@/lib/notifications';

export function CustomerLinkCode({ storeId, customerId, linked }: { storeId: string; customerId: string; linked: boolean }) {
  const [token, setToken] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  async function generate() {
    if (pending) return; setPending(true); setMessage('');
    const result = await actions.createCustomerLinkToken({ store_id: storeId, customer_id: customerId });
    setPending(false);
    if (result.error) { setMessage(result.error.message); return; }
    setToken(result.data.token); setExpiresAt(result.data.expiresAt);
  }
  async function copy(value: string, label: string) {
    try { await navigator.clipboard.writeText(value); setMessage(`${label} copiado. Entrégalo directamente a la persona verificada.`); }
    catch { setMessage(`No se pudo copiar ${label.toLocaleLowerCase('es-PE')}. Selecciónalo y entrégalo por un canal privado.`); }
  }
  return <section className="rounded-2xl border border-border bg-card p-5 sm:p-7"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Link2 size={18} aria-hidden="true" /></span><div><h2 className="font-heading text-lg font-semibold">Vinculación de cuenta</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{linked ? 'Esta ficha ya tiene una cuenta vinculada.' : 'Genera un código de un solo uso y compártelo con la persona tras verificar su identidad fuera de la app. Vence en 24 horas.'}</p></div></div>
    {!linked && <div className="mt-4 flex flex-wrap items-center gap-3"><Button type="button" variant="outline" disabled={pending} onClick={generate}>{pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}{token ? 'Generar nuevo código' : 'Generar código de vinculación'}</Button></div>}
    {token && <div className="mt-3 grid gap-2"><p className="text-xs leading-5 text-muted-foreground">La persona debe registrarse o iniciar sesión, abrir <code>/app/customer/link</code> e ingresar este código para reclamar su ficha.</p><code className="max-w-full break-all rounded-lg bg-muted px-3 py-2 font-mono text-xs">{token}</code><Button type="button" variant="secondary" size="sm" onClick={() => copy(token, 'Código')}>Copiar código</Button></div>}
    {expiresAt && <p className="mt-2 text-xs text-muted-foreground">Vence: {new Date(expiresAt).toLocaleString('es-PE')}</p>}{message && <p role="status" className="mt-3 text-sm text-muted-foreground">{message}</p>}</section>;
}

export default function CustomerLinkClaim() {
  const [pending, setPending] = useState(false); const [message, setMessage] = useState('');
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending) return;
    const form = new FormData(event.currentTarget); const token = String(form.get('token') ?? '').trim();
    if (!/^[a-f0-9]{64}$/.test(token)) { setMessage('Ingresa el código completo recibido del establecimiento.'); return; }
    setPending(true); setMessage(''); const result = await actions.claimCustomerLink({ token }); setPending(false);
    if (result.error) { setMessage(result.error.message); return; }
    announceNotificationChange();
    window.location.assign('/app/customer');
  }
  return <form className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:p-7" onSubmit={submit}>
    <label className="grid gap-1.5 text-sm font-medium">Código de un solo uso<input name="token" required minLength={64} maxLength={64} autoComplete="off" spellCheck={false} className="h-11 rounded-lg border border-input bg-background px-3 font-mono text-sm" placeholder="64 caracteres hexadecimales" /></label>
    <p className="text-sm leading-6 text-muted-foreground">El código vence en 24 horas. Al reclamarlo, tu cuenta queda vinculada a una ficha comercial en ese establecimiento.</p>
    <div className="flex flex-wrap items-center gap-3"><Button type="submit" disabled={pending}>{pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}Vincular cuenta</Button>{message && <p role="alert" className="text-sm text-destructive">{message}</p>}</div>
  </form>;
}
