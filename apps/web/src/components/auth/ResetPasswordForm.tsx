import { useState, type SubmitEvent } from 'react';
import { actions } from 'astro:actions';
import { LoaderCircle } from 'lucide-react';
import { Alert } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { passwordRequirementsState, resetPasswordSchema, type PasswordRequirementState } from '@/lib/auth-schemas';
import { fieldErrorsFrom, formValues, type FieldErrors } from './form-utils';
import PasswordInput from './PasswordInput';
import PasswordRequirements from './PasswordRequirements';

export default function ResetPasswordForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [requirements, setRequirements] = useState<PasswordRequirementState>(() => passwordRequirementsState(''));
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    setMessage(null);
    const result = resetPasswordSchema.safeParse(formValues(form));
    if (!result.success) {
      setErrors(fieldErrorsFrom(result.error));
      return;
    }
    setErrors({});
    setPending(true);
    void actions.updatePassword(result.data).then((response) => {
      if (response.error) {
        setMessage(response.error.message);
        return;
      }
      form.reset();
      setRequirements(passwordRequirementsState(''));
      setMessage('Contraseña actualizada. Inicia sesión con tu nueva contraseña.');
      window.setTimeout(() => window.location.assign('/login'), 900);
    }).catch(() => setMessage('No se pudo conectar. Inténtalo nuevamente.')).finally(() => setPending(false));
  }

  return (
    <section className="auth-page" aria-labelledby="reset-title">
      <header className="auth-page-heading">
        <h1 id="reset-title">Crea una nueva contraseña</h1>
        <p>Elige una contraseña segura para tu cuenta.</p>
      </header>
      <p className="auth-note" role="note">El enlace de recuperación debe ser válido y no haber vencido.</p>
      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        <PasswordInput id="reset-password" name="password" label="Nueva contraseña" autoComplete="new-password" required error={errors.password} onValueChange={(value) => setRequirements(passwordRequirementsState(value))} />
        <PasswordRequirements value={requirements} />
        <PasswordInput id="reset-confirm" name="confirmPassword" label="Confirmar contraseña" autoComplete="new-password" required error={errors.confirmPassword} />
        <Button type="submit" className="auth-form-submit" disabled={pending}>
          {pending && <LoaderCircle size={16} aria-hidden="true" />}
          {pending ? 'Actualizando…' : 'Actualizar contraseña'}
        </Button>
      </form>
      {message && <Alert variant="info" title="Estado de la contraseña"><span className="auth-form-message">{message}</span></Alert>}
      <p className="auth-form-links"><a className="auth-text-link" href="/login">Volver al login</a></p>
    </section>
  );
}
