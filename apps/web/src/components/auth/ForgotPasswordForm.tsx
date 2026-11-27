import { useState, type SubmitEvent } from 'react';
import { actions } from 'astro:actions';
import { LoaderCircle } from 'lucide-react';
import { Alert } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { forgotPasswordSchema } from '@/lib/auth-schemas';
import { fieldErrorsFrom, formValues, type FieldErrors } from './form-utils';
import { AuthField } from './AuthField';

export default function ForgotPasswordForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    setMessage(null);
    setPending(true);
    const result = forgotPasswordSchema.safeParse(formValues(form));
    if (!result.success) {
      setErrors(fieldErrorsFrom(result.error));
      setPending(false);
      return;
    }
    setErrors({});
    try {
      const response = await actions.requestPasswordReset(result.data);
      setMessage(response.error ? 'No se pudo procesar ahora. Inténtalo más tarde.' : response.data.message);
      if (!response.error) form.reset();
    } catch {
      setMessage('No se pudo procesar ahora. Inténtalo más tarde.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="auth-page" aria-labelledby="forgot-title">
      <header className="auth-page-heading">
        <h1 id="forgot-title">Recupera tu acceso</h1>
        <p>Ingresa el correo asociado a tu cuenta para continuar.</p>
      </header>
      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        <AuthField id="forgot-email" name="email" type="email" label="Correo electrónico" placeholder="nombre@negocio.pe" autoComplete="email" inputMode="email" required maxLength={254} error={errors.email} />
        <Button type="submit" className="auth-form-submit" disabled={pending}>
          {pending && <LoaderCircle size={16} aria-hidden="true" />}
          {pending ? 'Procesando…' : 'Enviar instrucciones'}
        </Button>
      </form>
      {message && <Alert variant="info" title="Solicitud procesada"><span className="auth-form-message">{message}</span></Alert>}
      <p className="auth-form-links"><a className="auth-text-link" href="/login">Volver al login</a></p>
    </section>
  );
}
