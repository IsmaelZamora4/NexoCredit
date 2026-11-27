import { useState } from 'react';
import { actions } from 'astro:actions';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { announceNotificationChange } from '@/lib/notifications';

export default function GenerateAccountCutButton({ storeId, customers }: { storeId: string; customers: { id: string; name: string }[] }) {
  const [customerId, setCustomerId] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  async function generate() {
    if (pending) return;
    setPending(true); setMessage('');
    const result = await actions.generateAccountCut({ store_id: storeId, customer_id: customerId });
    setPending(false);
    if (!result.error) announceNotificationChange();
    setMessage(result.error ? result.error.message : `Corte ${result.data.cutoff_date} generado. Vence ${result.data.due_date}.`);
  }
  return <div className="grid gap-3"><div className="flex flex-wrap items-center gap-3"><label className="grid gap-1 text-xs font-medium">Cliente<select value={customerId} onChange={(event) => setCustomerId(event.target.value)} className="h-10 min-w-64 rounded-lg border border-input bg-background px-3 text-sm font-normal"><option value="">Selecciona una ficha activa</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label><Button variant="outline" type="button" disabled={pending || !customerId} onClick={generate}>{pending && <LoaderCircle className="animate-spin" aria-hidden="true" />} Generar corte</Button></div><p className="text-xs text-muted-foreground">Genera el snapshot al corte aplicable de hoy. Se incluyen compras del día de corte completo y se ordenan por fecha de compra.</p>{message && <p role={message.startsWith('Corte ') ? 'status' : 'alert'} className="text-xs text-muted-foreground">{message}</p>}</div>;
}
