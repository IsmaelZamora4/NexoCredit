import { useState } from 'react';
import { actions } from 'astro:actions';
import { CreditCard, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { announceNotificationChange } from '@/lib/notifications';
import './CreditPaymentForm.css';

type Customer = { id: string; name: string; currency: string };
type Obligation = { id: string; customer_id: string; sequence: number; due_date: string; principal_balance: string; compensatory_balance: string; sale_id: string };
type Allocation = { obligation_id: string; moratory: string; compensatory: string; principal: string; total: string; days_late: number };

export default function CreditPaymentForm({ storeId, customers, obligations, today }: {
  storeId: string; customers: Customer[]; obligations: Obligation[]; today: string;
}) {
  const [customerId, setCustomerId] = useState('');
  const [paidAt, setPaidAt] = useState(today);
  const [selected, setSelected] = useState<string[]>([]);
  const [amount, setAmount] = useState('');
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [key, setKey] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const customer = customers.find((item) => item.id === customerId);
  const rows = obligations.filter((item) => item.customer_id === customerId);

  function resetQuote() { setAmount(''); setAllocations([]); setKey(''); setMessage(''); }

  async function preview() {
    if (!customerId || !selected.length || pending) { setMessage('Selecciona un cliente y una o más obligaciones completas.'); return; }
    setPending(true); resetQuote();
    const result = await actions.previewCreditPayment({ store_id: storeId, customer_id: customerId, obligation_ids: selected, paid_at: paidAt });
    setPending(false);
    if (result.error) { setMessage(result.error.message); return; }
    setAmount(result.data.amount); setAllocations(result.data.allocations as Allocation[]); setKey(crypto.randomUUID());
  }

  async function confirm() {
    if (!key || !amount || pending) return;
    setPending(true); setMessage('');
    const result = await actions.recordCreditPayment({ store_id: storeId, customer_id: customerId, obligation_ids: selected, paid_at: paidAt, idempotency_key: key });
    setPending(false);
    if (result.error) { setMessage(result.error.message); return; }
    announceNotificationChange();
    window.location.assign(`/app/store/payments?store=${encodeURIComponent(storeId)}&saved=payment`);
  }

  return <div className="payment-flow">
    <section className="payment-form-panel">
      <header className="payment-form-heading"><span><CreditCard size={18} aria-hidden="true" /></span><div><p>Operación comercial</p><h2>Registrar un cobro completo</h2><small>La liquidación respeta la prelación pactada y confirma las obligaciones al guardar.</small></div></header>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="payment-field">Cliente
          <select value={customerId} onChange={(event) => { setCustomerId(event.target.value); setSelected([]); resetQuote(); }} className="h-10 rounded-lg border border-input bg-background px-3 font-normal"><option value="">Selecciona un cliente</option>{customers.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.currency}</option>)}</select>
        </label>
        <label className="payment-field">Fecha efectiva del pago <span className="payment-help" role="img" aria-label="Información" title="La mora se calcula hasta esta fecha; el sistema liquida cada obligación completa.">ⓘ</span><input type="date" value={paidAt} onChange={(event) => { setPaidAt(event.target.value); resetQuote(); }} className="h-10 rounded-lg border border-input bg-background px-3 font-normal" /></label>
      </div>
      <div className="payment-section-title"><h3>Obligaciones exigibles</h3><p>El pago debe cancelar cada obligación seleccionada por completo.</p></div>
      {rows.length ? <div className="overflow-x-auto rounded-xl border border-border"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-muted/60 text-xs text-muted-foreground"><tr><th className="w-12 px-4 py-3">Elegir</th><th className="px-4 py-3">Venta</th><th className="px-4 py-3">Vence</th><th className="px-4 py-3">Capital pendiente</th><th className="px-4 py-3">Interés</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id} className="border-t border-border"><td className="px-4 py-3"><input aria-label={`Seleccionar obligación ${row.sequence}`} type="checkbox" checked={selected.includes(row.id)} onChange={(event) => { setSelected((current) => event.target.checked ? [...current, row.id] : current.filter((id) => id !== row.id)); resetQuote(); }} /></td><td className="px-4 py-3">{row.sale_id.slice(0, 8)} · cuota {row.sequence}</td><td className="px-4 py-3">{row.due_date}</td><td className="px-4 py-3 font-mono">{row.principal_balance}</td><td className="px-4 py-3 font-mono">{row.compensatory_balance}</td></tr>)}</tbody></table></div> : <p className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">Este cliente no tiene obligaciones pendientes.</p>}
      <div className="payment-action-row"><Button type="button" variant="outline" disabled={pending || !rows.length} onClick={preview}>{pending && <LoaderCircle className="animate-spin" aria-hidden="true" />} Calcular liquidación</Button>{message && <p role="alert" className="text-sm text-destructive">{message}</p>}</div>
    </section>
    {amount && <section className="payment-preview"><header><div><p>Vista previa</p><h2>Liquidación completa</h2><small>Fecha efectiva {paidAt} · {customer?.currency}</small></div><span>Prelación aplicada</span></header><div className="payment-total"><span>Total a cobrar</span><strong>{customer?.currency} {amount}</strong><small>El servidor volverá a liquidar antes de guardar.</small></div><div className="overflow-x-auto rounded-xl border border-border bg-card"><table className="w-full min-w-[540px] text-left text-sm"><thead className="bg-muted/60 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Concepto</th><th className="px-4 py-3">Días de mora</th><th className="px-4 py-3">Mora</th><th className="px-4 py-3">Interés</th><th className="px-4 py-3">Capital</th><th className="px-4 py-3">Total</th></tr></thead><tbody>{allocations.map((item) => <tr key={item.obligation_id} className="border-t border-border"><td className="px-4 py-3">Obligación {item.obligation_id.slice(0, 8)}</td><td className="px-4 py-3">{item.days_late}</td><td className="px-4 py-3 font-mono">{item.moratory}</td><td className="px-4 py-3 font-mono">{item.compensatory}</td><td className="px-4 py-3 font-mono">{item.principal}</td><td className="px-4 py-3 font-mono">{item.total}</td></tr>)}</tbody></table></div><div className="payment-confirm-row"><Button type="button" disabled={pending} onClick={confirm}>{pending && <LoaderCircle className="animate-spin" aria-hidden="true" />} Confirmar cobro completo</Button><p>La prelación es mora, interés compensatorio y capital.</p></div>{message && <p role="alert" className="text-sm text-destructive">{message}</p>}</section>}
  </div>;
}
