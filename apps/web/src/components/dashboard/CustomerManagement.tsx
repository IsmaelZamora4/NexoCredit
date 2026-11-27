import { useState, type SubmitEvent } from 'react';
import { actions } from 'astro:actions';
import { LoaderCircle, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { customerFormSchema, filterNumericInput } from '@/lib/business-schemas';
import { announceNotificationChange } from '@/lib/notifications';

export interface CustomerRecord {
  id: string; given_names: string; family_names: string; identity_document_type: string;
  identity_document_number: string; email: string | null; phone: string | null; address: string | null;
  credit_currency: string; credit_limit: string; compensatory_rate_type: 'nominal' | 'effective';
  compensatory_rate: string; compensatory_rate_period: string | null; capitalization_frequency: string | null;
  moratory_rate_type: 'nominal' | 'effective'; moratory_rate: string; moratory_rate_period: string | null;
  moratory_capitalization_frequency: string | null; moratory_parameters: string | null; max_installments: number | null; cutoff_day: number | null;
  payment_day: number | null; status: 'active' | 'inactive';
}

const fields = [
  ['given_names', 'Nombres'], ['family_names', 'Apellidos'], ['identity_document_type', 'Tipo de documento'],
  ['identity_document_number', 'Número de documento'], ['email', 'Correo'], ['phone', 'Teléfono'], ['address', 'Dirección'],
  ['credit_currency', 'Moneda'], ['credit_limit', 'Límite de crédito'], ['compensatory_rate', 'Tasa compensatoria (decimal)'],
  ['compensatory_rate_period', 'Periodo de tasa compensatoria'], ['capitalization_frequency', 'Capitalización compensatoria por año'],
  ['moratory_rate', 'Tasa moratoria (decimal)'], ['moratory_rate_period', 'Periodo de tasa moratoria'], ['moratory_capitalization_frequency', 'Capitalización moratoria por año'], ['moratory_parameters', 'Parámetros de mora'],
  ['max_installments', 'Máximo de cuotas'], ['cutoff_day', 'Día de corte'], ['payment_day', 'Día de pago'],
] as const;
const fieldHelp: Partial<Record<(typeof fields)[number][0], string>> = {
  given_names: 'Usa los nombres como aparecen en el documento de identidad.',
  family_names: 'Usa los apellidos como aparecen en el documento de identidad.',
  identity_document_type: 'Ejemplo: DNI, CE u otro documento verificado por el establecimiento.',
  identity_document_number: 'Identificador para control comercial; no ingreses datos ajenos a la ficha.',
  email: 'Correo opcional. Se usa para preparar una activación por invitación.',
  phone: 'Teléfono de contacto opcional, con código de país si corresponde.',
  address: 'Dirección de referencia opcional, hasta 500 caracteres.',
  credit_currency: 'Código ISO de 3 letras, por ejemplo PEN o USD. No mezcles monedas.',
  credit_limit: 'Importe máximo de capital financiado disponible. Hasta 2 decimales.',
  compensatory_rate: 'Decimal: 0.12 equivale a 12%. La tasa nominal debe ser anual.',
  compensatory_rate_period: 'Efectiva: anual, mensual, trimestral, semestral o diaria. Nominal: anual.',
  capitalization_frequency: 'Para tasa nominal, número de capitalizaciones por año (1–360).',
  moratory_rate: 'Tasa pactada para mora, como decimal; 0.36 equivale a 36%.',
  moratory_rate_period: 'Efectiva: elige la periodicidad. Nominal: anual.',
  moratory_capitalization_frequency: 'Para tasa nominal, frecuencia de capitalización por año.',
  max_installments: 'Máximo pactado, entero de 1 a 360. Obligatorio para vender en cuotas.',
  cutoff_day: 'Día del mes, de 1 a 31. El día de corte completo se incluye.',
  payment_day: 'Día del mes, de 1 a 31. En meses cortos se ajusta al último día.',
};
const numericInputOptions: Partial<Record<(typeof fields)[number][0], { decimalPlaces: number; integerDigits: number }>> = {
  credit_limit: { decimalPlaces: 2, integerDigits: 12 },
  compensatory_rate: { decimalPlaces: 9, integerDigits: 9 },
  moratory_rate: { decimalPlaces: 9, integerDigits: 9 },
  max_installments: { decimalPlaces: 0, integerDigits: 3 },
  cutoff_day: { decimalPlaces: 0, integerDigits: 2 },
  payment_day: { decimalPlaces: 0, integerDigits: 2 },
};

function CustomerForm({ storeId, customer }: { storeId: string; customer?: CustomerRecord }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending) return;
    const form = new FormData(event.currentTarget);
    const value: Record<string, string> = Object.fromEntries(fields.map(([key]) => [key, String(form.get(key) ?? '')]));
    value.compensatory_rate_type = String(form.get('compensatory_rate_type') ?? 'nominal');
    value.moratory_rate_type = String(form.get('moratory_rate_type') ?? 'nominal');
    value.status = String(form.get('status') ?? 'active');
    const parsed = customerFormSchema.safeParse(value);
    if (!parsed.success) { setMessage(parsed.error.issues[0]?.message ?? 'Revisa los datos.'); return; }
    if (customer?.status === 'active' && parsed.data.status === 'inactive' && !window.confirm('¿Desactivar esta ficha comercial?')) return;
    setPending(true); setMessage('');
    const result = customer
      ? await actions.updateCustomer({ ...parsed.data, customer_id: customer.id, store_id: storeId })
      : await actions.createCustomer({ ...parsed.data, store_id: storeId });
    setPending(false);
    if (result.error) { setMessage(result.error.message); return; }
    announceNotificationChange();
    window.location.assign(`/app/store/customers/${result.data.id}?store=${encodeURIComponent(storeId)}&saved=customer`);
  }
  return <form className="grid gap-5" onSubmit={submit}>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map(([key, label]) => {
        const numeric = numericInputOptions[key];
        return <label className="grid gap-1.5 text-sm font-medium" key={key}>{label}
        <input className="h-10 rounded-lg border border-input bg-background px-3 font-normal" name={key} required={!['email','phone','address','moratory_parameters','capitalization_frequency','moratory_capitalization_frequency'].includes(key)} inputMode={numeric ? numeric.decimalPlaces ? 'decimal' : 'numeric' : undefined} pattern={numeric ? numeric.decimalPlaces ? `(?:0|[1-9][0-9]{0,${numeric.integerDigits - 1}})(?:\\.[0-9]{1,${numeric.decimalPlaces}})?` : '[0-9]+' : undefined} onChange={numeric ? (event) => { event.currentTarget.value = filterNumericInput(event.currentTarget.value, numeric.decimalPlaces, numeric.integerDigits); } : undefined} max={key === 'max_installments' ? 360 : undefined} min={['max_installments','cutoff_day','payment_day'].includes(key) ? 1 : undefined} maxLength={numeric ? numeric.integerDigits + (numeric.decimalPlaces ? numeric.decimalPlaces + 1 : 0) : undefined} aria-describedby={fieldHelp[key] ? `${key}-help` : undefined} defaultValue={customer ? String(customer[key] ?? '') : key === 'credit_currency' ? 'PEN' : ''} />
        {fieldHelp[key] && <span id={`${key}-help`} className="text-xs font-normal leading-5 text-muted-foreground">{fieldHelp[key]}</span>}
      </label>;
      })}
      <label className="grid gap-1.5 text-sm font-medium">Tipo de tasa compensatoria<select name="compensatory_rate_type" className="h-10 rounded-lg border border-input bg-background px-3 font-normal" defaultValue={customer?.compensatory_rate_type ?? 'nominal'}><option value="nominal">Nominal</option><option value="effective">Efectiva</option></select></label>
      <label className="grid gap-1.5 text-sm font-medium">Tipo de tasa moratoria<select name="moratory_rate_type" className="h-10 rounded-lg border border-input bg-background px-3 font-normal" defaultValue={customer?.moratory_rate_type ?? 'nominal'}><option value="nominal">Nominal</option><option value="effective">Efectiva</option></select></label>
      <label className="grid gap-1.5 text-sm font-medium">Estado<select name="status" className="h-10 rounded-lg border border-input bg-background px-3 font-normal" defaultValue={customer?.status ?? 'active'}><option value="active">Activo</option><option value="inactive">Inactivo</option></select></label>
    </div>
    <p className="text-xs leading-5 text-muted-foreground">Ingresa 0.12 para 12%. Nominal: periodo anual y frecuencia de capitalización por año. Efectiva: periodo anual, mensual o diario. El motor aplica 360/30; completa la frecuencia de cada tasa nominal.</p>
    <div className="flex flex-wrap items-center gap-3"><Button disabled={pending} type="submit">{pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}{customer ? 'Guardar cambios' : <><Plus aria-hidden="true" /> Registrar cliente</>}</Button>{message && <p role="alert" className="text-sm text-destructive">{message}</p>}</div>
  </form>;
}

export function CustomerEditor({ storeId, customer }: { storeId: string; customer?: CustomerRecord }) {
  return <section className="rounded-2xl border border-border bg-card p-5 sm:p-7"><h2 className="mb-5 font-heading text-lg font-semibold">{customer ? 'Editar ficha comercial' : 'Nueva ficha comercial'}</h2><CustomerForm storeId={storeId} customer={customer} /></section>;
}

export default function CustomerManagement({ storeId, customers }: { storeId: string; customers: CustomerRecord[] }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const filtered = customers.filter((customer) => (status === 'all' || customer.status === status) && `${customer.given_names} ${customer.family_names} ${customer.identity_document_number}`.toLocaleLowerCase('es-PE').includes(query.toLocaleLowerCase('es-PE')));
  return <div className="grid gap-6">
    <CustomerEditor storeId={storeId} />
    <section className="grid gap-4" aria-labelledby="customer-list-title">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="customer-list-title" className="font-heading text-lg font-semibold">Clientes</h2><p className="mt-1 text-sm text-muted-foreground">{filtered.length} de {customers.length} registros</p></div><div className="flex flex-wrap gap-2"><label className="flex h-10 items-center gap-2 rounded-lg border border-input bg-background px-3"><Search size={16} aria-hidden="true" /><span className="sr-only">Buscar cliente</span><input className="w-52 bg-transparent text-sm outline-none" placeholder="Nombre o documento" value={query} onChange={(event) => setQuery(event.target.value)} /></label><label className="sr-only" htmlFor="customer-status-filter">Filtrar por estado</label><select id="customer-status-filter" className="h-10 rounded-lg border border-input bg-background px-3 text-sm" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="all">Todos</option><option value="active">Activos</option><option value="inactive">Inactivos</option></select></div></div>
      {filtered.length ? <div className="overflow-x-auto rounded-2xl border border-border bg-card"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-muted/60 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Cliente</th><th className="px-4 py-3">Documento</th><th className="px-4 py-3">Límite</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Acción</th></tr></thead><tbody>{filtered.map((customer) => <tr key={customer.id} className="border-t border-border"><td className="px-4 py-3 font-medium">{customer.given_names} {customer.family_names}</td><td className="px-4 py-3">{customer.identity_document_type} · {customer.identity_document_number}</td><td className="px-4 py-3 font-mono">{customer.credit_currency} {customer.credit_limit}</td><td className="px-4 py-3">{customer.status === 'active' ? 'Activo' : 'Inactivo'}</td><td className="px-4 py-3"><a className="font-medium text-primary underline-offset-4 hover:underline" href={`/app/store/customers/${customer.id}?store=${encodeURIComponent(storeId)}`}>Ver ficha</a></td></tr>)}</tbody></table></div> : <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center"><p className="font-medium">{query ? 'No hay coincidencias' : 'Aún no hay clientes'}</p><p className="mt-1 text-sm text-muted-foreground">{query ? 'Prueba con otro nombre o documento.' : 'Registra una ficha comercial para comenzar.'}</p></div>}
    </section>
  </div>;
}
