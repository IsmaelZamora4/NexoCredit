import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes, SelectHTMLAttributes } from 'react';
import { Info, MoreHorizontal } from 'lucide-react';

export function IconButton({ label, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return <button {...props} type={props.type ?? 'button'} aria-label={label} title={label} className={`icon-button ${props.className ?? ''}`}>
    {children}<span className="sr-only">{label}</span>
  </button>;
}

export function DropdownMenu() {
  return <details className="catalog-menu"><summary className="icon-button cursor-pointer list-none" aria-label="Abrir menú de acciones"><MoreHorizontal size={18} aria-hidden="true" /></summary><div className="catalog-menu-items" role="group" aria-label="Acciones de ejemplo"><button type="button">Ver detalle</button><button type="button">Descargar estado</button></div></details>;
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`catalog-control catalog-input ${props.className ?? ''}`} />;
}

export function Label({ children, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label {...props} className={`block text-sm font-medium ${props.className ?? ''}`}>{children}</label>;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`catalog-control catalog-input min-h-24 resize-y ${props.className ?? ''}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`catalog-control catalog-input ${props.className ?? ''}`} />;
}

export function Checkbox({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <label className="inline-flex cursor-pointer items-center gap-2 text-sm"><input {...props} type="checkbox" className="accent-primary" />{label}</label>;
}

export function RadioGroup({ legend, children }: { legend: string; children: ReactNode }) {
  return <fieldset className="flex flex-wrap gap-4"><legend className="mb-2 text-sm font-medium">{legend}</legend>{children}</fieldset>;
}

export function Switch({ label, defaultChecked = false }: { label: string; defaultChecked?: boolean }) {
  return <label className="inline-flex cursor-pointer items-center gap-3 text-sm"><input className="catalog-switch" type="checkbox" role="switch" defaultChecked={defaultChecked} /><span>{label}</span></label>;
}

export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return <span className="catalog-tooltip" tabIndex={0} aria-label={label}>{children}<Info aria-hidden="true" size={15} /><span role="tooltip">{label}</span></span>;
}
