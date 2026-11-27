import { useState, type SubmitEvent } from 'react';
import { actions } from 'astro:actions';
import { LoaderCircle } from 'lucide-react';
import { Alert } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { loginSchema } from '@/lib/auth-schemas';
import { invalidCredentialsMessage } from '@/lib/auth-routes';
import { fieldErrorsFrom, formValues, type FieldErrors } from './form-utils';
import { AuthField } from './AuthField';
import PasswordInput from './PasswordInput';

export default function LoginForm({ initialMessage = null }: { initialMessage?: string | null }) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(initialMessage);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || success) return;
    const form = event.currentTarget;
    setMessage(null);
    setPending(true);
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    const result = loginSchema.safeParse({
      ...formValues(form),
    });
    if (!result.success) {
      setErrors(fieldErrorsFrom(result.error));
      setPending(false);
      return;
    }

    setErrors({});
    try {
      const response = await actions.signIn(result.data);
      if (response.error) setMessage('No se pudo completar el inicio de sesión. Inténtalo nuevamente.');
      else if (response.data.success) {
        setSuccess(true);
        window.location.assign('/app');
      } else setMessage(response.data.message ?? invalidCredentialsMessage);
    } catch {
      setMessage('No se pudo conectar. Revisa tu conexión e inténtalo nuevamente.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="auth-page" aria-labelledby="login-title">
      <header className="auth-page-heading">
        <h1 id="login-title">Bienvenido de nuevo</h1>
        <p>Ingresa tus datos para continuar con la gestión de tu negocio.</p>
      </header>
      <form className="auth-form" noValidate onSubmit={handleSubmit} aria-busy={pending}>
        <AuthField
          id="login-email"
          name="email"
          type="email"
          label="Correo electrónico"
          placeholder="nombre@negocio.pe"
          autoComplete="username"
          inputMode="email"
          required
          maxLength={254}
          error={errors.email}
        />
        <PasswordInput
          id="login-password"
          name="password"
          label="Contraseña"
          autoComplete="current-password"
          required
          error={errors.password}
        />
        <div className="auth-options">
          <a className="auth-text-link" href="/forgot-password">Olvidé mi contraseña</a>
        </div>
        <Button type="submit" className="auth-form-submit" disabled={pending || success}>
          {pending && <LoaderCircle size={16} aria-hidden="true" />}
          {pending ? 'Validando datos…' : 'Iniciar sesión'}
        </Button>
      </form>
      {message && <Alert variant="destructive" title={initialMessage ? 'Enlace no válido' : 'No se pudo iniciar sesión'}><span className="auth-form-message">{message}</span></Alert>}
      <p className="auth-form-links"><span>¿Aún no tienes cuenta?</span><a className="auth-text-link" href="/register">Crear cuenta</a></p>
    </section>
  );
}
