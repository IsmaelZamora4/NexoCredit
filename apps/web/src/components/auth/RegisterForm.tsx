import { useState, type SubmitEvent } from 'react';
import { actions } from 'astro:actions';
import { Check, LoaderCircle } from 'lucide-react';
import { Alert } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { passwordRequirementsState, registerSchema } from '@/lib/auth-schemas';
import { fieldErrorsFrom, formValues, type FieldErrors } from './form-utils';
import { AuthField } from './AuthField';
import PasswordInput from './PasswordInput';

export default function RegisterForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [confirmationRequired, setConfirmationRequired] = useState(false);
  const [passwordState, setPasswordState] = useState(passwordRequirementsState(''));
  const [message, setMessage] = useState('');

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || confirmationRequired) return;
    setPending(true);
    setMessage('');
    const result = registerSchema.safeParse(formValues(event.currentTarget));
    if (!result.success) {
      setErrors(fieldErrorsFrom(result.error));
      setPending(false);
      return;
    }

    setErrors({});
    try {
      const response = await actions.registerAccount(result.data);
      if (response.error) {
        setMessage('No se pudo crear la cuenta. Revisa los datos o inténtalo más tarde.');
      } else if (response.data.requiresEmailConfirmation) {
        setConfirmationRequired(true);
        setMessage('La cuenta se registró. Supabase requiere confirmar el correo antes de iniciar sesión.');
      } else {
        window.location.assign('/app');
      }
    } catch {
      setMessage('No se pudo conectar. Revisa tu conexión e inténtalo nuevamente.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="auth-page" aria-labelledby="register-title">
      <header className="auth-page-heading">
        <h1 id="register-title">Crea tu cuenta</h1>
        <p>Regístrate para acceder a NexoCredit con tu correo y contraseña.</p>
      </header>
      <form className="auth-form" noValidate onSubmit={handleSubmit} aria-busy={pending}>
        <AuthField
          id="register-name"
          name="fullName"
          label="Nombre completo"
          autoComplete="name"
          required
          maxLength={100}
          error={errors.fullName}
        />
        <AuthField
          id="register-email"
          name="email"
          type="email"
          label="Correo electrónico"
          placeholder="nombre@negocio.pe"
          autoComplete="email"
          inputMode="email"
          required
          maxLength={254}
          error={errors.email}
        />
        <PasswordInput
          id="register-password"
          name="password"
          label="Contraseña"
          autoComplete="new-password"
          required
          maxLength={128}
          error={errors.password}
          onValueChange={(value) => setPasswordState(passwordRequirementsState(value))}
        />
        <ul className="auth-password-requirements" aria-label="Requisitos de contraseña">
          <li data-met={passwordState.minimumLength}><Check size={14} aria-hidden="true" />Al menos 12 caracteres</li>
          <li data-met={passwordState.maximumLength}><Check size={14} aria-hidden="true" />Máximo 128 caracteres</li>
        </ul>
        <PasswordInput
          id="register-confirm-password"
          name="confirmPassword"
          label="Confirma tu contraseña"
          autoComplete="new-password"
          required
          maxLength={128}
          error={errors.confirmPassword}
        />
        <Button type="submit" className="auth-form-submit" disabled={pending || confirmationRequired}>
          {pending && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
          {pending ? 'Creando cuenta…' : 'Crear cuenta'}
        </Button>
      </form>
      <p className="auth-form-note mt-3">El registro no asigna permisos. Un administrador debe vincular tu cuenta a un establecimiento o ficha de cliente.</p>
      {message && <Alert variant={confirmationRequired ? 'info' : 'destructive'} title={confirmationRequired ? 'Confirma tu correo' : 'No se pudo completar el registro'}><span className="auth-form-message">{message}</span></Alert>}
      {confirmationRequired && <p className="auth-form-note mt-3">Si el proyecto no tiene correo de Auth configurado, el propietario debe desactivar Confirm email en Supabase para la demostración.</p>}
      <p className="auth-form-links"><span>¿Ya tienes una cuenta?</span><a className="auth-text-link" href="/login">Iniciar sesión</a></p>
    </section>
  );
}
