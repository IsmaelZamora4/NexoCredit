import { useState, type SubmitEvent } from 'react';
import { actions } from 'astro:actions';
import { LoaderCircle } from 'lucide-react';
import { Alert } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { activateAccountSchema, passwordRequirementsState, type PasswordRequirementState } from '@/lib/auth-schemas';
import { fieldErrorsFrom, formValues, type FieldErrors } from './form-utils';
import { AuthField } from './AuthField';
import PasswordInput from './PasswordInput';
import PasswordRequirements from './PasswordRequirements';

export default function ActivateAccountForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [requirements, setRequirements] = useState<PasswordRequirementState>(() => passwordRequirementsState(''));
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    setMessage(null);
    const result = activateAccountSchema.safeParse(formValues(form));
    if (!result.success) {
      setErrors(fieldErrorsFrom(result.error));
      return;
    }
    setErrors({});
    setPending(true);
    void actions.activateAccount(result.data).then((response) => {
      if (response.error) {
        setMessage(response.error.message);
        return;
      }
      form.reset();
      setRequirements(passwordRequirementsState(''));
      setMessage('Cuenta activada. Abriendo tu espacio de trabajo…');
      window.setTimeout(() => window.location.assign('/app'), 900);
    }).catch(() => setMessage('No se pudo conectar. Inténtalo nuevamente.')).finally(() => setPending(false));
  }

  return (
    <section className="auth-page" aria-labelledby="activate-title">
      <header className="auth-page-heading">
        <h1 id="activate-title">Activa tu cuenta</h1>
        <p>Completa tus datos para activar el acceso a NexoCredit.</p>
      </header>
      <p className="auth-note" role="note">La activación requiere una invitación válida verificada por el servidor. No se asignan roles.</p>
      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        <AuthField id="activate-name" name="name" label="Nombre completo" autoComplete="name" required maxLength={100} error={errors.name} />
        <PasswordInput id="activate-password" name="password" label="Nueva contraseña" autoComplete="new-password" required error={errors.password} onValueChange={(value) => setRequirements(passwordRequirementsState(value))} />
        <PasswordRequirements value={requirements} />
        <PasswordInput id="activate-confirm" name="confirmPassword" label="Confirmar contraseña" autoComplete="new-password" required error={errors.confirmPassword} />
        <Button type="submit" className="auth-form-submit" disabled={pending}>
          {pending && <LoaderCircle size={16} aria-hidden="true" />}
          {pending ? 'Activando…' : 'Continuar'}
        </Button>
      </form>
      {message && <Alert variant="info" title="Estado de activación"><span className="auth-form-message">{message}</span></Alert>}
      <p className="auth-form-links"><a className="auth-text-link" href="/login">Volver al login</a></p>
    </section>
  );
}
