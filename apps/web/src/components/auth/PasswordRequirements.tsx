import { Check, Circle } from 'lucide-react';
import type { PasswordRequirementState } from '@/lib/auth-schemas';

export default function PasswordRequirements({ value }: { value: PasswordRequirementState }) {
  const requirements = [
    ['minimumLength', 'Al menos 12 caracteres'],
    ['maximumLength', 'Hasta 128 caracteres'],
  ] as const;

  return (
    <ul className="auth-password-requirements" aria-label="Requisitos de contraseña">
      {requirements.map(([key, label]) => {
        const met = value[key];
        const Icon = met ? Check : Circle;
        return <li key={key} data-met={met}><Icon size={14} aria-hidden="true" />{label}</li>;
      })}
    </ul>
  );
}
