import type { ReactNode } from 'react';
import { AlertCircle, Inbox, LoaderCircle } from 'lucide-react';

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="state-panel" role="region" aria-label={title}><Inbox aria-hidden="true" size={20} className="text-muted-foreground" /><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function LoadingState({ label = 'Cargando información' }: { label?: string }) {
  return <div className="state-inline" role="status"><LoaderCircle aria-hidden="true" className="animate-spin" size={17} /><span>{label}</span></div>;
}

export function ErrorState({ title, description }: { title: string; description: string }) {
  return <div className="state-error" role="alert"><AlertCircle aria-hidden="true" size={18} /><div><h3>{title}</h3><p>{description}</p></div></div>;
}

export function Alert({ variant = 'info', title, children }: { variant?: 'info' | 'success' | 'warning' | 'destructive'; title: string; children: ReactNode }) {
  return <div className={`alert alert-${variant}`} role={variant === 'destructive' ? 'alert' : 'status'}><strong>{title}</strong><div>{children}</div></div>;
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton ${className}`} />;
}

export function Avatar({ initials, label }: { initials: string; label: string }) {
  return <span className="avatar" role="img" aria-label={label}>{initials}</span>;
}
