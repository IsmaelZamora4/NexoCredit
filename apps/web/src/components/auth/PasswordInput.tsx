import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input, Label } from '@/components/ui/primitives';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> & {
  label: string;
  error?: string;
  onValueChange?: (value: string) => void;
};

export default function PasswordInput({ id, label, error, onValueChange, ...props }: Props) {
  const [visible, setVisible] = useState(false);
  const errorId = id ? `${id}-error` : undefined;
  const describedBy = [props['aria-describedby'], error ? errorId : undefined].filter(Boolean).join(' ') || undefined;

  return (
    <div className="auth-field">
      <Label htmlFor={id}>{label}</Label>
      <div className="auth-password-wrap">
        <Input
          {...props}
          id={id}
          type={visible ? 'text' : 'password'}
          className="auth-input"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onValueChange?.(event.currentTarget.value)}
        />
        <button
          type="button"
          className="auth-password-toggle"
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      </div>
      {error && <span id={errorId} className="auth-field-error" role="alert">{error}</span>}
    </div>
  );
}
