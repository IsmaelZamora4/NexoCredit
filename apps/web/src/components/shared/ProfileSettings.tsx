import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { actions } from 'astro:actions';
import { Camera, LoaderCircle, LockKeyhole, Mail, Trash2, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { announceNotificationChange } from '@/lib/notifications';

interface Props {
  fullName: string;
  email: string;
  emailVerified: boolean;
  avatarUrl: string | null;
  accountStatus: 'active' | 'inactive';
  createdAt: string;
  roles: string[];
}

export function ProfileSettings({ fullName, email, emailVerified, avatarUrl, accountStatus, createdAt, roles }: Props) {
  const [name, setName] = useState(fullName);
  const [newEmail, setNewEmail] = useState(email);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [pending, setPending] = useState<'name' | 'email' | 'password' | 'avatar' | null>(null);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview(null);
      return;
    }
    const preview = URL.createObjectURL(avatarFile);
    setAvatarPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [avatarFile]);

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending('name');
    setMessage(null);
    const { error } = await actions.updateProfileName({ fullName: name });
    setPending(null);
    if (error) {
      setMessage({ kind: 'error', text: error.message });
      return;
    }
    announceNotificationChange();
    window.location.reload();
  }

  async function requestEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending('email');
    setMessage(null);
    const { data, error } = await actions.updateProfileEmail({ email: newEmail });
    setPending(null);
    setMessage(error
      ? { kind: 'error', text: error.message }
      : { kind: 'success', text: data.message });
    if (!error) announceNotificationChange();
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending('password');
    setMessage(null);
    const { error } = await actions.updateProfilePassword({ password: newPassword, confirmPassword });
    setPending(null);
    if (error) {
      setMessage({ kind: 'error', text: error.message });
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    announceNotificationChange();
    setMessage({ kind: 'success', text: 'Contraseña actualizada.' });
  }

  function chooseAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0] ?? null;
    setMessage(null);
    if (!file) {
      setAvatarFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarFile(null);
      setMessage({ kind: 'error', text: 'La imagen debe pesar hasta 5 MB.' });
      event.currentTarget.value = '';
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAvatarFile(null);
      setMessage({ kind: 'error', text: 'Usa una imagen JPG, PNG o WebP.' });
      event.currentTarget.value = '';
      return;
    }
    setAvatarFile(file);
  }

  async function uploadAvatar() {
    if (!avatarFile || pending) return;
    setPending('avatar');
    setMessage(null);
    const formData = new FormData();
    formData.set('avatar', avatarFile);
    const { data, error } = await actions.uploadProfileAvatar(formData);
    setPending(null);
    if (error) {
      setMessage({ kind: 'error', text: error.message });
      return;
    }
    if (data.cleanupPending) setMessage({ kind: 'success', text: 'Foto actualizada. La anterior quedó pendiente de limpieza.' });
    announceNotificationChange();
    window.location.reload();
  }

  async function removeAvatar() {
    if (!avatarUrl || pending || !window.confirm('¿Quitar tu foto de perfil?')) return;
    setPending('avatar');
    setMessage(null);
    const { data, error } = await actions.removeProfileAvatar();
    setPending(null);
    if (error) {
      setMessage({ kind: 'error', text: error.message });
      return;
    }
    announceNotificationChange();
    if (data.cleanupPending) setMessage({ kind: 'success', text: 'Foto quitada del perfil. El archivo quedó pendiente de limpieza.' });
    window.location.reload();
  }

  const displayedAvatar = avatarPreview ?? avatarUrl;
  const accountInitial = (name.trim() || email).charAt(0).toLocaleUpperCase('es-PE');

  return <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(17rem,.8fr)]">
    <div className="grid content-start gap-5">
      <section className="grid gap-5 rounded-2xl border border-border bg-card p-5 sm:p-7" aria-labelledby="profile-data-title">
        <header>
          <h2 id="profile-data-title" className="font-heading text-lg font-semibold">Datos personales</h2>
          <p className="mt-1 text-sm text-muted-foreground">Actualiza tu nombre y foto de perfil.</p>
        </header>

        <div className="flex flex-wrap items-center gap-4">
          <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-muted text-2xl font-semibold text-primary" aria-label="Foto de perfil">
            {displayedAvatar ? <img src={displayedAvatar} alt="" className="size-full object-cover" /> : <span>{accountInitial}</span>}
          </div>
          <div className="grid justify-items-start gap-2">
            <label htmlFor="profile-avatar" className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-input bg-background px-3 text-sm font-medium hover:bg-muted">
              <Camera size={16} aria-hidden="true" /> Elegir foto
            </label>
            <input id="profile-avatar" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={chooseAvatar} />
            <span className="text-xs text-muted-foreground">JPG, PNG o WebP · máximo 5 MB</span>
            {avatarUrl && !avatarFile && <Button type="button" size="sm" variant="outline" onClick={removeAvatar} disabled={pending !== null}><Trash2 size={15} aria-hidden="true" /> Quitar foto</Button>}
            {avatarFile && <Button type="button" size="sm" onClick={uploadAvatar} disabled={pending !== null}>
              {pending === 'avatar' && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              {pending === 'avatar' ? 'Subiendo…' : 'Guardar foto'}
            </Button>}
          </div>
        </div>

        <form className="grid gap-4 border-t border-border pt-5" onSubmit={saveName}>
          <label className="grid gap-1.5 text-sm font-medium" htmlFor="profile-full-name">
            Nombre completo
            <input id="profile-full-name" name="fullName" value={name} onChange={(event) => setName(event.currentTarget.value)} required minLength={2} maxLength={160} autoComplete="name" className="h-10 rounded-lg border border-input bg-background px-3 font-normal" />
          </label>
          <Button type="submit" disabled={pending !== null || name.trim() === fullName}>{pending === 'name' && <LoaderCircle className="animate-spin" aria-hidden="true" />}{pending === 'name' ? 'Guardando…' : 'Guardar nombre'}</Button>
        </form>
      </section>

      <section className="grid gap-5 rounded-2xl border border-border bg-card p-5 sm:p-7" aria-labelledby="profile-email-title">
        <header>
          <h2 id="profile-email-title" className="flex items-center gap-2 font-heading text-lg font-semibold"><Mail size={18} aria-hidden="true" /> Correo electrónico</h2>
          <p className="mt-1 text-sm text-muted-foreground">Correo actual: {email || 'No disponible'} · {emailVerified ? 'Verificado' : 'Pendiente de verificación'}</p>
        </header>
        <form className="grid gap-4" onSubmit={requestEmailChange}>
          <label className="grid gap-1.5 text-sm font-medium" htmlFor="profile-new-email">
            Nuevo correo
            <input id="profile-new-email" name="email" type="email" value={newEmail} onChange={(event) => setNewEmail(event.currentTarget.value)} required maxLength={254} autoComplete="email" className="h-10 rounded-lg border border-input bg-background px-3 font-normal" />
          </label>
          <p className="text-xs leading-5 text-muted-foreground">Supabase enviará los pasos de confirmación que requiera la configuración de tu cuenta.</p>
          <Button type="submit" variant="outline" disabled={pending !== null || newEmail.trim().toLowerCase() === email.toLowerCase()}>{pending === 'email' && <LoaderCircle className="animate-spin" aria-hidden="true" />}{pending === 'email' ? 'Solicitando…' : 'Cambiar correo'}</Button>
        </form>
      </section>

      <section className="grid gap-5 rounded-2xl border border-border bg-card p-5 sm:p-7" aria-labelledby="profile-password-title">
        <header>
          <h2 id="profile-password-title" className="flex items-center gap-2 font-heading text-lg font-semibold"><LockKeyhole size={18} aria-hidden="true" /> Contraseña</h2>
          <p className="mt-1 text-sm text-muted-foreground">Usa al menos 12 caracteres.</p>
        </header>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={changePassword}>
          <label className="grid gap-1.5 text-sm font-medium" htmlFor="profile-new-password">
            Nueva contraseña
            <input id="profile-new-password" name="password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.currentTarget.value)} required minLength={12} maxLength={128} autoComplete="new-password" className="h-10 rounded-lg border border-input bg-background px-3 font-normal" />
          </label>
          <label className="grid gap-1.5 text-sm font-medium" htmlFor="profile-confirm-password">
            Confirmar contraseña
            <input id="profile-confirm-password" name="confirmPassword" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.currentTarget.value)} required minLength={12} maxLength={128} autoComplete="new-password" className="h-10 rounded-lg border border-input bg-background px-3 font-normal" />
          </label>
          <Button type="submit" variant="outline" disabled={pending !== null} className="sm:col-span-2">{pending === 'password' && <LoaderCircle className="animate-spin" aria-hidden="true" />}{pending === 'password' ? 'Actualizando…' : 'Cambiar contraseña'}</Button>
        </form>
      </section>

      {message && <p role={message.kind === 'error' ? 'alert' : 'status'} className={message.kind === 'error' ? 'text-sm text-destructive' : 'text-sm text-primary'}>{message.text}</p>}
    </div>

    <aside className="grid content-start gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6" aria-labelledby="profile-account-title">
      <h2 id="profile-account-title" className="flex items-center gap-2 font-heading text-lg font-semibold"><UserRound size={18} aria-hidden="true" /> Información de la cuenta</h2>
      <dl className="grid gap-4 text-sm">
        <div><dt className="text-muted-foreground">Estado</dt><dd className="mt-1 font-medium">{accountStatus === 'active' ? 'Activa' : 'Inactiva'}</dd></div>
        <div><dt className="text-muted-foreground">Creada</dt><dd className="mt-1 font-medium">{new Date(createdAt).toLocaleDateString('es-PE', { dateStyle: 'long', timeZone: 'America/Lima' })}</dd></div>
        <div><dt className="text-muted-foreground">Accesos</dt><dd className="mt-1 grid gap-1 font-medium">{roles.length ? roles.map((role) => <span key={role}>{role}</span>) : <span>Sin espacio vinculado</span>}</dd></div>
      </dl>
    </aside>
  </div>;
}
