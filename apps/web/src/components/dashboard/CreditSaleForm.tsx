import { useState, type SubmitEvent } from 'react';
import { actions } from 'astro:actions';
import { LoaderCircle, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SaleMode } from '@/lib/financial-api';
import { filterNumericInput } from '@/lib/business-schemas';
import { announceNotificationChange } from '@/lib/notifications';
import './CreditSaleForm.css';

type Customer = { id: string; given_names: string; family_names: string; credit_currency: string; max_installments: number | null; status: string };
type Item = { id: string; name: string; unit_of_measure: string; cash_price: string; credit_list_price: string; allows_month_end: boolean; allows_installments: boolean };
type Preview = {
  purchase_at?: string; ruleset_version: string; mode: SaleMode; currency: string; rate_type: string; quoted_rate: string;
  rate_periods_per_year: number; annual_effective_rate: string; equivalent_monthly_rate: string; cash_total: string;
  credit_principal: string; credit_basis: string; cutoff_date: string; financing_days: number; grace_interest: string; total_payable: string;
  obligations: { sequence: number; due_date: string; principal: string; compensatory: string; total: string }[];
  items: { catalog_item_id: string; name: string; quantity: string; cash_line_total: string; credit_line_total: string }[];
};

export default function CreditSaleForm({ storeId, customers, items }: { storeId: string; customers: Customer[]; items: Item[] }) {
  const [customerId, setCustomerId] = useState('');
  const [mode, setMode] = useState<SaleMode>('month_end');
  const [installments, setInstallments] = useState('3');
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<Preview | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const customer = customers.find((candidate) => candidate.id === customerId);
  const availableItems = items.filter((item) => mode === 'month_end' ? item.allows_month_end : item.allows_installments);

  function clearPreview() { setPreview(null); setMessage(''); }

  async function simulate(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !customer) { setMessage('Selecciona un cliente activo.'); return; }
    if (mode === 'installments' && (!customer.max_installments || Number(installments) < 1 || Number(installments) > customer.max_installments)) {
      setMessage(`Ingresa entre 1 y ${customer.max_installments ?? 0} cuotas.`); return;
    }
    const lines = availableItems.filter((item) => (quantities[item.id] ?? '') !== '' && (quantities[item.id] ?? '') !== '0')
      .map((item) => ({ catalog_item_id: item.id, quantity: quantities[item.id] }));
    if (!lines.length) { setMessage('Agrega al menos un artículo con cantidad válida.'); return; }
    setPending(true); setMessage('');
    const nextKey = crypto.randomUUID();
    const result = await actions.previewCreditSale({ store_id: storeId, customer_id: customerId, mode, lines, installments: mode === 'month_end' ? 1 : Number(installments) });
    setPending(false);
    if (result.error) { setPreview(null); setMessage(result.error.message); return; }
    setPreview(result.data as Preview); setIdempotencyKey(nextKey);
  }

  async function confirm() {
    if (!preview || !customer || !idempotencyKey || pending) return;
    setPending(true); setMessage('');
    const lines = availableItems.filter((item) => (quantities[item.id] ?? '') !== '' && (quantities[item.id] ?? '') !== '0')
      .map((item) => ({ catalog_item_id: item.id, quantity: quantities[item.id] }));
    const result = await actions.createCreditSale({
      store_id: storeId, customer_id: customerId, mode, lines,
      installments: mode === 'month_end' ? 1 : Number(installments),
      purchase_at: preview.purchase_at!, idempotency_key: idempotencyKey,
    });
    setPending(false);
    if (result.error) { setMessage(result.error.message); return; }
    announceNotificationChange();
    window.location.assign(`/app/store/sales?store=${encodeURIComponent(storeId)}&saved=sale`);
  }

  return <div className="sale-flow">
    {!customers.length && <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-foreground" role="status">No hay clientes activos con condiciones crediticias completas. Completa tasa, periodo, límite, máximo de cuotas, corte y pago antes de registrar ventas.</p>}
    <form className="sale-form-panel" onSubmit={simulate}>
      <header className="sale-form-heading"><span className="sale-heading-icon"><Plus size={17} aria-hidden="true" /></span><div><p>Operación comercial</p><h2>Prepara la venta a crédito</h2><span>La vista previa verifica condiciones actuales antes de registrar.</span></div></header>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="sale-field">Cliente activo
          <select required value={customerId} onChange={(event) => { setCustomerId(event.target.value); clearPreview(); }} className="h-10 rounded-lg border border-input bg-background px-3 font-normal">
            <option value="">Selecciona un cliente</option>{customers.map((entry) => <option key={entry.id} value={entry.id}>{entry.given_names} {entry.family_names} · {entry.credit_currency}</option>)}
          </select>
          <span className="text-xs font-normal text-muted-foreground">Solo fichas activas con corte, pago, tasas y máximo pactados.</span>
        </label>
        <label className="sale-field">Modalidad <span className="sale-help" role="img" aria-label="Información" title="Fin de mes genera una obligación al vencimiento del ciclo; cuotas crea un cronograma francés mensual.">ⓘ</span>
          <select value={mode} onChange={(event) => { setMode(event.target.value as SaleMode); clearPreview(); }} className="h-10 rounded-lg border border-input bg-background px-3 font-normal">
            <option value="month_end">Pago al fin de mes</option><option value="installments">Cuotas mensuales</option>
          </select>
        </label>
        {mode === 'installments' && <label className="sale-field">Número de cuotas <span className="sale-help" role="img" aria-label="Información" title="La gracia total se capitaliza antes de calcular las cuotas. La primera cuota vence en el siguiente período mensual.">ⓘ</span>
          <input type="text" inputMode="numeric" pattern="[0-9]{1,3}" maxLength={3} value={installments} onChange={(event) => { setInstallments(filterNumericInput(event.target.value, 0, 3)); clearPreview(); }} className="h-10 rounded-lg border border-input bg-background px-3 font-normal" disabled={!customer?.max_installments} required />
          <span className="text-xs font-normal text-muted-foreground">Máximo pactado: {customer?.max_installments ?? 'condiciones incompletas'}.</span>
        </label>}
      </div>
      <section className="sale-items-section" aria-labelledby="sale-items-title">
        <div><h3 id="sale-items-title">Artículos</h3><p>Indica cantidades positivas; admite hasta tres decimales. Precios se vuelven a consultar al confirmar.</p></div>
        {availableItems.length ? <div className="overflow-x-auto rounded-xl border border-border"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-muted/60 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Artículo</th><th className="px-4 py-3">Precio crédito</th><th className="px-4 py-3">Cantidad</th></tr></thead><tbody>{availableItems.map((item) => <tr key={item.id} className="border-t border-border"><td className="px-4 py-3 font-medium">{item.name}<span className="ml-2 text-xs font-normal text-muted-foreground">por {item.unit_of_measure}</span></td><td className="px-4 py-3 font-mono">{customer?.credit_currency ?? 'PEN'} {item.credit_list_price}</td><td className="px-4 py-3"><input aria-label={`Cantidad de ${item.name}`} inputMode="decimal" pattern="(?:0|[1-9]\d{0,8})(?:\.\d{1,3})?" value={quantities[item.id] ?? ''} onChange={(event) => { setQuantities((old) => ({ ...old, [item.id]: filterNumericInput(event.target.value, 3, 9) })); clearPreview(); }} className="h-9 w-28 rounded-lg border border-input bg-background px-3 font-mono" placeholder="0" /></td></tr>)}</tbody></table></div> : <p className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">No hay artículos activos para esta modalidad.</p>}
      </section>
      <div className="sale-form-footer"><Button disabled={pending || !customers.length || !availableItems.length} type="submit">{pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />} Simular venta</Button>{message && <p role="alert" className="text-sm text-destructive">{message}</p>}</div>
    </form>
    {preview && <section className="sale-preview" aria-labelledby="preview-title">
      <header className="sale-preview-heading"><div><p>Vista previa · {preview.ruleset_version}</p><h2 id="preview-title">Revisión de la operación</h2><span>Corte {preview.cutoff_date} · {preview.financing_days} días comerciales iniciales</span></div><span className="sale-preview-mode">{mode === 'installments' ? `${preview.obligations.length} cuotas` : 'Fin de mes'}</span></header>
      <div className="sale-summary-grid"><article className="sale-total-card"><span>Total a pagar</span><strong>{preview.currency} {preview.total_payable}</strong><small>{preview.obligations.length} obligación{preview.obligations.length === 1 ? '' : 'es'} · fechas según el cronograma</small></article><div className="sale-summary-metrics"><Metric label="Capital financiado" value={`${preview.currency} ${preview.credit_principal}`} /><Metric label="Precio al contado" value={`${preview.currency} ${preview.cash_total}`} /><Metric label="Capital utilizado" value={`${preview.currency} ${preview.credit_basis}`} /></div></div>
      <div className="sale-rate-grid"><Metric label="Tasa pactada" value={`${preview.quoted_rate} · ${preview.rate_type} · ${preview.rate_periods_per_year}/año`} /><Metric label="Tasa efectiva anual equivalente" value={preview.annual_effective_rate} /><Metric label="Tasa efectiva mensual" value={preview.equivalent_monthly_rate} /><Metric label="Gracia capitalizada" value={`${preview.currency} ${preview.grace_interest}`} /></div>
      <section className="sale-schedule" aria-labelledby="schedule-title"><div><h3 id="schedule-title">Cronograma de amortización</h3><p>Fechas e importes calculados por el motor financiero.</p></div><div className="overflow-x-auto rounded-xl border border-border bg-card"><table className="w-full min-w-[560px] text-left text-sm"><thead className="bg-muted/60 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Cuota</th><th className="px-4 py-3">Vencimiento</th><th className="px-4 py-3">Capital</th><th className="px-4 py-3">Interés</th><th className="px-4 py-3">Total</th></tr></thead><tbody>{preview.obligations.map((row) => <tr key={row.sequence} className="border-t border-border"><td className="px-4 py-3">{row.sequence}</td><td className="px-4 py-3">{row.due_date}</td><td className="px-4 py-3 font-mono">{row.principal}</td><td className="px-4 py-3 font-mono">{row.compensatory}</td><td className="px-4 py-3 font-mono font-semibold">{row.total}</td></tr>)}</tbody></table></div></section>
      <div className="sale-preview-actions"><Button disabled={pending} type="button" onClick={confirm}>{pending && <LoaderCircle className="animate-spin" aria-hidden="true" />} Confirmar y registrar</Button><Button variant="outline" type="button" disabled={pending} onClick={() => { clearPreview(); setIdempotencyKey(''); }}>Editar operación</Button><p>El servidor vuelve a calcular con precios, condiciones y autorización actuales.</p></div>
      {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
    </section>}
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <article className="sale-metric"><p>{label}</p><strong>{value}</strong></article>;
}
