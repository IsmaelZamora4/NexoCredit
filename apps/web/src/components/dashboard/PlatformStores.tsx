import { useState, type SubmitEvent } from 'react';
import { actions } from 'astro:actions';
import { ArrowUpRight, Building2, LoaderCircle, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { storeFormSchema, storeUpdateSchema } from '@/lib/business-schemas';
import { announceNotificationChange } from '@/lib/notifications';

interface StoreRecord {
  id: string;
  name: string;
  slug: string;
  legal_name: string | null;
  tax_id: string | null;
  status: 'active' | 'inactive';
}

interface StoreAdminRecord {
  store_id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
  status: 'active' | 'inactive';
}

type StoreAdminLinkType = 'invite' | 'recovery';
interface StoreAdminAccessLink { url: string; type: StoreAdminLinkType }

function StoreForm({ store, admins }: { store?: StoreRecord; admins?: StoreAdminRecord[] }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const values = {
      name: String(form.get('name') ?? ''),
      slug: String(form.get('slug') ?? ''),
      legal_name: String(form.get('legal_name') ?? ''),
      tax_id: String(form.get('tax_id') ?? ''),
    };
    const parsed = store ? storeUpdateSchema.safeParse({
      ...values, store_id: store.id, status: String(form.get('status') ?? store.status),
    }) : storeFormSchema.safeParse(values);
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message ?? 'Revisa los datos ingresados.');
      return;
    }

    setPending(true);
    setMessage('');
    const result = store
      ? await actions.updateStore({ ...parsed.data, store_id: store.id, status: String(form.get('status') ?? store.status) as 'active' | 'inactive' })
      : await actions.createStore(parsed.data);
    setPending(false);
    if (result.error) {
      setMessage(result.error.message);
      return;
    }
    announceNotificationChange();
    window.location.assign('/app/admin/stores?saved=store');
  }

  return <>
    <form className="grid gap-4" onSubmit={submit}>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="grid gap-1.5 text-sm font-medium">Nombre comercial
        <input className="h-10 rounded-lg border border-input bg-background px-3 font-normal" name="name" required maxLength={160} defaultValue={store?.name ?? ''} />
        <span className="text-xs font-normal text-muted-foreground">Nombre visible en los espacios de trabajo. Ejemplo: Bodega Central.</span>
      </label>
      <label className="grid gap-1.5 text-sm font-medium">Identificador URL
        <input className="h-10 rounded-lg border border-input bg-background px-3 font-mono text-sm font-normal" name="slug" required maxLength={160} pattern="[a-z0-9]+(-[a-z0-9]+)*" title="Usa minúsculas, números y guiones." defaultValue={store?.slug ?? ''} />
        <span className="text-xs font-normal text-muted-foreground">Solo minúsculas, números y guiones; no se genera automáticamente.</span>
      </label>
      <label className="grid gap-1.5 text-sm font-medium">Razón social <span className="text-xs font-normal text-muted-foreground">Opcional</span>
        <input className="h-10 rounded-lg border border-input bg-background px-3 font-normal" name="legal_name" maxLength={200} defaultValue={store?.legal_name ?? ''} />
        <span className="text-xs font-normal text-muted-foreground">Denominación legal, hasta 200 caracteres.</span>
      </label>
      <label className="grid gap-1.5 text-sm font-medium">RUC u otro identificador tributario <span className="text-xs font-normal text-muted-foreground">Opcional</span>
        <input className="h-10 rounded-lg border border-input bg-background px-3 font-mono text-sm font-normal" name="tax_id" maxLength={32} defaultValue={store?.tax_id ?? ''} />
        <span className="text-xs font-normal text-muted-foreground">Identificador tributario o comercial; no se valida frente a SUNAT.</span>
      </label>
      {store && <label className="grid gap-1.5 text-sm font-medium">Estado
        <select className="h-10 rounded-lg border border-input bg-background px-3 font-normal" name="status" defaultValue={store.status}>
          <option value="active">Activo</option><option value="inactive">Inactivo</option>
        </select>
      </label>}
    </div>
    <div className="flex flex-wrap items-center gap-3">
      <Button type="submit" disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : store ? <ArrowUpRight aria-hidden="true" /> : <Plus aria-hidden="true" />}
        {pending ? 'Guardando…' : store ? 'Guardar cambios' : 'Crear establecimiento'}
      </Button>
      {message && <p className="text-sm text-muted-foreground" role="status">{message}</p>}
    </div>
    </form>
    {store && <StoreAdmins store={store} admins={admins ?? []} />}
  </>;
}

function StoreAdmins({ store, admins }: { store: StoreRecord; admins: StoreAdminRecord[] }) {
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [email, setEmail] = useState('');
  const [inviteUrl, setInviteUrl] = useState('');
  const [accessLinks, setAccessLinks] = useState<Record<string, StoreAdminAccessLink>>({});
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  async function assign(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setMessage('');
    const result = await actions.linkRegisteredStoreAdmin({ store_id: store.id, email: registeredEmail });
    setPending(false);
    if (result.error) {
      setMessage(result.error.message);
      return;
    }
    announceNotificationChange();
    window.location.assign('/app/admin/stores?saved=membership');
  }

  async function invite(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setMessage(''); setInviteUrl('');
    const result = await actions.provisionStoreAdmin({ store_id: store.id, email });
    setPending(false);
    if (result.error) { setMessage(result.error.message); return; }
    announceNotificationChange();
    setInviteUrl(result.data.inviteUrl);
    setMessage('Cuenta creada y membresía asignada. Comparte el enlace solo con la persona verificada.');
  }

  async function copyInviteLink() {
    if (!inviteUrl) return;
    try { await navigator.clipboard.writeText(inviteUrl); setMessage('Enlace copiado. Entrégalo directamente a la persona verificada.'); }
    catch { setMessage('No se pudo copiar. Selecciona el enlace y entrégalo por un canal privado.'); }
  }

  async function regenerateInvite(admin: StoreAdminRecord) {
    if (pending) return;
    setPending(true); setMessage('');
    const result = await actions.generateStoreAdminAccessLink({ store_id: store.id, user_id: admin.user_id });
    setPending(false);
    if (result.error) { setMessage(result.error.message); return; }
    const { linkType, accessUrl } = result.data;
    setAccessLinks((current) => ({ ...current, [admin.user_id]: { url: accessUrl, type: linkType } }));
    setMessage(linkType === 'recovery'
      ? 'Enlace de recuperación listo para establecer una contraseña. No se envió correo.'
      : 'Enlace de activación listo. No se envió correo.');
  }

  async function copyAccessLink(userId: string) {
    const link = accessLinks[userId];
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setMessage(link.type === 'recovery'
        ? 'Enlace copiado. Ábrelo para establecer la contraseña.'
        : 'Enlace copiado. Ábrelo para activar la cuenta.');
    } catch { setMessage('No se pudo copiar. Selecciona el enlace y ábrelo en privado.'); }
  }

  async function toggle(admin: StoreAdminRecord) {
    const nextStatus = admin.status === 'active' ? 'inactive' : 'active';
    if (nextStatus === 'inactive' && !window.confirm('¿Desactivar esta membresía de administrador?')) return;
    setPending(true);
    setMessage('');
    const result = await actions.setStoreAdmin({ store_id: store.id, user_id: admin.user_id, status: nextStatus });
    setPending(false);
    if (result.error) setMessage(result.error.message);
    else { announceNotificationChange(); window.location.assign('/app/admin/stores?saved=membership'); }
  }

  return <div className="grid gap-3 border-t border-border pt-4">
    <h3 className="font-heading text-sm font-semibold">Administradores</h3>
    {admins.length > 0 ? <ul className="grid gap-2">
      {admins.map((admin) => <li className="grid gap-2 rounded-lg bg-muted/50 px-3 py-2.5" key={admin.user_id}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="grid gap-0.5 text-sm"><span>{admin.full_name || 'Cuenta registrada'} <span className="ml-1 text-xs text-muted-foreground">{admin.status === 'active' ? 'Activo' : 'Inactivo'}</span></span>{admin.email && <span className="text-xs text-muted-foreground">{admin.email}</span>}</span>
          <div className="flex flex-wrap gap-2">
            {admin.status === 'active' && <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => regenerateInvite(admin)}>{pending ? 'Preparando…' : 'Generar enlace de acceso'}</Button>}
            <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => toggle(admin)}>{admin.status === 'active' ? 'Desactivar' : 'Reactivar'}</Button>
          </div>
        </div>
        {accessLinks[admin.user_id] && <div className="grid gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
          <p className="text-xs leading-5 text-foreground">{accessLinks[admin.user_id].type === 'recovery'
            ? 'Enlace temporal de recuperación. Úsalo para establecer una contraseña nueva; vence según la configuración de Auth.'
            : 'Enlace temporal de activación de un solo uso. Úsalo para activar la cuenta; vence según la configuración de Auth.'} No se envió por correo. Entrégalo solo a la persona verificada.</p>
          <input aria-label={`Enlace de ${accessLinks[admin.user_id].type === 'recovery' ? 'recuperación' : 'activación'} de ${admin.full_name || 'administrador'}`} readOnly value={accessLinks[admin.user_id].url} onFocus={(event) => event.currentTarget.select()} className="h-9 min-w-0 rounded-md border border-input bg-background px-2 font-mono text-xs" />
          <Button type="button" variant="secondary" size="sm" onClick={() => copyAccessLink(admin.user_id)}>Copiar enlace de {accessLinks[admin.user_id].type === 'recovery' ? 'recuperación' : 'activación'}</Button>
        </div>}
      </li>)}
    </ul> : <p className="text-sm text-muted-foreground">Sin administradores asignados.</p>}
    <form className="grid gap-2" onSubmit={assign}>
      <p className="text-xs leading-5 text-muted-foreground">Para una cuenta ya registrada, ingresa su correo. Este paso solo vincula la cuenta; no crea usuarios ni envía invitaciones.</p>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <label className="sr-only" htmlFor={`admin-registered-email-${store.id}`}>Correo de cuenta registrada</label>
        <input id={`admin-registered-email-${store.id}`} className="h-10 rounded-lg border border-input bg-background px-3 text-sm" type="email" autoComplete="email" required maxLength={254} placeholder="Correo de cuenta registrada" value={registeredEmail} onChange={(event) => setRegisteredEmail(event.target.value)} />
        <Button type="submit" variant="secondary" disabled={pending}>{pending ? 'Vinculando…' : 'Vincular administrador'}</Button>
      </div>
    </form>
    <form className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]" onSubmit={invite}>
      <p className="text-xs leading-5 text-muted-foreground sm:col-span-2">Para una persona que aún no se registró, puedes mantener el flujo de invitación.</p>
      <label className="sr-only" htmlFor={`admin-email-${store.id}`}>Correo del nuevo administrador</label>
      <input id={`admin-email-${store.id}`} className="h-10 rounded-lg border border-input bg-background px-3 text-sm" type="email" autoComplete="email" required maxLength={254} placeholder="Correo del nuevo administrador" value={email} onChange={(event) => setEmail(event.target.value)} />
      <Button type="submit" variant="outline" disabled={pending}>{pending ? 'Preparando…' : 'Crear cuenta e invitación'}</Button>
    </form>
    {inviteUrl && <div className="grid gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3"><p className="text-xs leading-5 text-foreground">Enlace de un solo uso. No lo guardes en mensajes públicos ni Git; expira según la configuración de Auth.</p><input aria-label="Enlace de activación" readOnly value={inviteUrl} onFocus={(event) => event.currentTarget.select()} className="h-9 min-w-0 rounded-md border border-input bg-background px-2 font-mono text-xs" /><Button type="button" variant="secondary" size="sm" onClick={copyInviteLink}>Copiar enlace de activación</Button></div>}
    <p className="text-xs leading-5 text-muted-foreground">Verifica la identidad antes de asignar acceso. Registro público no concede roles. Los enlaces manuales se entregan directamente y no se envían por correo.</p>
    {message && <p className="text-sm text-muted-foreground" role="status">{message}</p>}
  </div>;
}

export default function PlatformStores({ stores, admins }: { stores: StoreRecord[]; admins: StoreAdminRecord[] }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const visibleStores = stores.filter((store) =>
    (status === 'all' || store.status === status)
    && `${store.name} ${store.slug} ${store.legal_name ?? ''} ${store.tax_id ?? ''}`.toLocaleLowerCase('es-PE').includes(query.toLocaleLowerCase('es-PE')),
  );
  return <div className="grid gap-7">
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-7" aria-labelledby="create-store-title">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><Plus size={18} aria-hidden="true" /></span>
        <div><h2 id="create-store-title" className="font-heading text-lg font-semibold">Nuevo establecimiento</h2><p className="mt-1 text-sm text-muted-foreground">Registra un espacio comercial sin crear cuentas de acceso.</p></div>
      </div>
      <StoreForm />
    </section>

    <section className="grid gap-4" aria-labelledby="stores-list-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 id="stores-list-title" className="font-heading text-lg font-semibold">Establecimientos</h2><p className="mt-1 text-sm text-muted-foreground">{visibleStores.length} de {stores.length}</p></div>
        <div className="flex flex-wrap gap-2"><label className="flex h-10 items-center gap-2 rounded-lg border border-input bg-background px-3"><Search size={16} aria-hidden="true" /><span className="sr-only">Buscar establecimiento</span><input className="w-44 bg-transparent text-sm outline-none" placeholder="Nombre o identificador" value={query} onChange={(event) => setQuery(event.target.value)} /></label><label className="sr-only" htmlFor="store-status-filter">Filtrar por estado</label><select id="store-status-filter" className="h-10 rounded-lg border border-input bg-background px-3 text-sm" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="all">Todos los estados</option><option value="active">Activos</option><option value="inactive">Inactivos</option></select></div>
      </div>
      {visibleStores.length ? <div className="grid gap-3">
        {visibleStores.map((store) => <details key={store.id} className="group rounded-2xl border border-border bg-card">
          <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-4 px-5 py-4 marker:hidden">
            <span className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground"><Building2 size={18} aria-hidden="true" /></span><span className="min-w-0"><span className="block truncate font-medium">{store.name}</span><span className="mt-0.5 block font-mono text-xs text-muted-foreground">/{store.slug}</span></span></span>
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${store.status === 'active' ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'}`}>{store.status === 'active' ? 'Activo' : 'Inactivo'}</span>
          </summary>
          <div className="grid gap-5 border-t border-border px-5 py-5"><StoreForm store={store} admins={admins.filter((admin) => admin.store_id === store.id)} /></div>
        </details>)}
      </div> : <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center"><Building2 className="mx-auto text-muted-foreground" aria-hidden="true" /><h3 className="mt-3 font-medium">{stores.length ? 'Sin coincidencias' : 'Aún no hay establecimientos'}</h3><p className="mt-1 text-sm text-muted-foreground">{stores.length ? 'Ajusta la búsqueda o el estado.' : 'Crea el primero desde el formulario superior.'}</p></div>}
    </section>
  </div>;
}
