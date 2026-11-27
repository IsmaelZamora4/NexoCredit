import { useState } from 'react';
import { Check, MousePointerClick } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function HydrationCheck() {
  const [confirmed, setConfirmed] = useState(false);

  return (
    <div className="flex flex-col items-center gap-3">
      <Button
        className="h-11 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        onClick={() => setConfirmed(true)}
      >
        {confirmed ? (
          <Check aria-hidden="true" />
        ) : (
          <MousePointerClick aria-hidden="true" />
        )}
        {confirmed ? 'Hidratación confirmada' : 'Probar interacción React'}
      </Button>
      <p className="text-sm text-slate-600" aria-live="polite" role="status">
        {confirmed
          ? 'El componente React respondió correctamente.'
          : 'Presiona el botón para verificar la hidratación.'}
      </p>
    </div>
  );
}
