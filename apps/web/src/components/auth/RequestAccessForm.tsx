import { useState, type SubmitEvent } from 'react';
import { Alert } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { Label, Select } from '@/components/ui/primitives';
import { requestAccessSchema } from '@/lib/auth-schemas';
import { fieldErrorsFrom, formValues, type FieldErrors } from './form-utils';
import { AuthField } from './AuthField';

export default function RequestAccessForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setMessage(null);
    const result = requestAccessSchema.safeParse(formValues(form));
    if (!result.success) {
      setErrors(fieldErrorsFrom(result.error));
      return;
    }
    setErrors({});
    form.reset();
    setMessage('Los datos se validaron en este dispositivo. En esta fase no se envía ni almacena la solicitud.');
  }

  return (
    <section className="auth-page auth-form-wide" aria-labelledby="request-title">
      <header className="auth-page-heading">
        <h1 id="request-title">Conversemos sobre tu negocio</h1>
        <p>Cuéntanos un poco de tu establecimiento para conocer tu interés en NexoCredit.</p>
      </header>
      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        <div className="auth-form-grid">
          <AuthField id="request-name" name="fullName" label="Nombre completo" autoComplete="name" required maxLength={100} error={errors.fullName} />
          <AuthField id="request-business" name="businessName" label="Nombre del establecimiento" autoComplete="organization" required maxLength={120} error={errors.businessName} />
          <AuthField id="request-email" name="email" type="email" label="Correo electrónico" placeholder="nombre@negocio.pe" autoComplete="email" inputMode="email" required maxLength={254} error={errors.email} />
          <AuthField id="request-phone" name="phone" type="tel" label="Teléfono (opcional)" placeholder="+51 987 654 321" autoComplete="tel" maxLength={25} error={errors.phone} />
          <div className="auth-field">
            <Label htmlFor="request-type">Tipo de negocio</Label>
            <Select id="request-type" name="businessType" defaultValue="" required aria-invalid={errors.businessType ? true : undefined} aria-describedby={errors.businessType ? 'request-type-error' : undefined}>
              <option value="" disabled>Selecciona una opción</option>
              <option value="bodega-tienda">Bodega o tienda</option>
              <option value="ferreteria">Ferretería</option>
              <option value="moda-calzado">Moda y calzado</option>
              <option value="alimentos-bebidas">Alimentos y bebidas</option>
              <option value="servicios">Servicios</option>
              <option value="otro">Otro</option>
            </Select>
            {errors.businessType && <span id="request-type-error" className="auth-field-error" role="alert">{errors.businessType}</span>}
          </div>
        </div>
        <p className="auth-form-note">Formulario de demostración. No compartiremos ni guardaremos estos datos en esta fase.</p>
        <Button type="submit" className="auth-form-submit">Validar mis datos</Button>
      </form>
      {message && <Alert variant="info" title="Solicitud no enviada"><span className="auth-form-message">{message}</span></Alert>}
      <p className="auth-form-links"><span>¿Ya tienes acceso?</span><a className="auth-text-link" href="/login">Iniciar sesión</a></p>
    </section>
  );
}
