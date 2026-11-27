import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Alert } from '@/components/shared/states';

export { Alert };

export function Dialog({
  open, onOpenChange, title, description, children, sheet = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  sheet?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return <dialog
    ref={ref}
    className={`catalog-modal ${sheet ? 'catalog-sheet' : ''}`}
    aria-labelledby={titleId}
    onClose={() => onOpenChange(false)}
    onCancel={() => onOpenChange(false)}
    onClick={(event) => { if (event.target === event.currentTarget) onOpenChange(false); }}
  >
    <h2 id={titleId} className="font-heading text-lg font-semibold">{title}</h2>
    {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
    {children}
  </dialog>;
}
