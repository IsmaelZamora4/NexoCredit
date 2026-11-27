import type { InputHTMLAttributes } from 'react';
import { Input, Label } from '@/components/ui/primitives';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
};

export function AuthField({ id, label, error, className = '', ...props }: Props) {
  const errorId = id ? `${id}-error` : undefined;
  const describedBy = [props['aria-describedby'], error ? errorId : undefined].filter(Boolean).join(' ') || undefined;

  return (
    <div className="auth-field">
      <Label htmlFor={id}>{label}</Label>
      <Input
        {...props}
        id={id}
        className={`auth-input ${className}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
      {error && <span id={errorId} className="auth-field-error" role="alert">{error}</span>}
    </div>
  );
}
