import { useEffect, useState, type SubmitEvent } from 'react';
import { actions } from 'astro:actions';
import { LoaderCircle, Search, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { filterNumericInput, productFormSchema } from '@/lib/business-schemas';
import { announceNotificationChange } from '@/lib/notifications';

export interface CatalogRecord {
  id: string; name: string; item_type: 'product' | 'service'; brand: string | null; supplier: string | null;
  description: string | null; unit_of_measure: string; cash_price: string; credit_list_price: string;
  allows_month_end: boolean; allows_installments: boolean; image_path: string | null; image_url: string | null; status: 'active' | 'inactive';
}

function ItemForm({ storeId, item }: { storeId: string; item?: CatalogRecord }) {
  const [pending, setPending] = useState(false); const [message, setMessage] = useState('');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState(item?.image_url ?? null);
  useEffect(() => {
    if (!selectedImage) return;
    const previewUrl = URL.createObjectURL(selectedImage);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [selectedImage]);
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending) return;
    const form = new FormData(event.currentTarget);
    const values = {
      name: String(form.get('name') ?? ''), item_type: String(form.get('item_type') ?? 'product'),
      brand: String(form.get('brand') ?? ''), supplier: String(form.get('supplier') ?? ''), description: String(form.get('description') ?? ''),
      unit_of_measure: String(form.get('unit_of_measure') ?? ''), cash_price: String(form.get('cash_price') ?? ''), credit_list_price: String(form.get('credit_list_price') ?? ''),
      allows_month_end: form.get('allows_month_end') === 'on', allows_installments: form.get('allows_installments') === 'on', status: String(form.get('status') ?? 'active'),
    };
    const parsed = productFormSchema.safeParse(values);
    if (!parsed.success) { setMessage(parsed.error.issues[0]?.message ?? 'Revisa los datos.'); return; }
    if (item?.status === 'active' && parsed.data.status === 'inactive' && !window.confirm('¿Desactivar este artículo del catálogo?')) return;
    setPending(true); setMessage(''); const image = form.get('image');
    let uploadedPath: string | undefined;
    if (image instanceof File && image.size) {
      const upload = new FormData(); upload.set('store_id', storeId); upload.set('image', image);
      const uploaded = await actions.uploadCatalogImage(upload);
      if (uploaded.error) { setPending(false); setMessage(uploaded.error.message); return; }
      uploadedPath = uploaded.data.path;
    }
    const input = { ...parsed.data, store_id: storeId, ...(uploadedPath ? { image_path: uploadedPath } : {}) };
    const result = item
      ? await actions.updateCatalogItem({ ...input, product_id: item.id, remove_image: form.get('remove_image') === 'on' })
      : await actions.createCatalogItem(input);
    setPending(false);
    if (result.error) { setMessage(result.error.message); return; }
    announceNotificationChange();
    const target = item
      ? `/app/store/catalog/${item.id}?store=${encodeURIComponent(storeId)}&saved=catalog`
      : `/app/store/catalog?store=${encodeURIComponent(storeId)}&saved=catalog`;
    window.location.assign(target);
  }
  return <form className="grid gap-4" onSubmit={submit}>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <label className="grid gap-1.5 text-sm font-medium">Nombre<input name="name" required maxLength={160} defaultValue={item?.name ?? ''} className="h-10 rounded-lg border border-input bg-background px-3 font-normal" /></label>
      <label className="grid gap-1.5 text-sm font-medium">Tipo<select name="item_type" defaultValue={item?.item_type ?? 'product'} className="h-10 rounded-lg border border-input bg-background px-3 font-normal"><option value="product">Producto</option><option value="service">Servicio</option></select></label>
      <label className="grid gap-1.5 text-sm font-medium">Unidad de medida<input name="unit_of_measure" required maxLength={80} placeholder="unidad, hora, servicio…" defaultValue={item?.unit_of_measure ?? ''} className="h-10 rounded-lg border border-input bg-background px-3 font-normal" /><span className="text-xs font-normal text-muted-foreground">Unidad de venta, por ejemplo unidad, kilogramo, hora o servicio.</span></label>
      <label className="grid gap-1.5 text-sm font-medium">Marca<input name="brand" maxLength={160} defaultValue={item?.brand ?? ''} className="h-10 rounded-lg border border-input bg-background px-3 font-normal" /></label>
      <label className="grid gap-1.5 text-sm font-medium">Proveedor<input name="supplier" maxLength={200} defaultValue={item?.supplier ?? ''} className="h-10 rounded-lg border border-input bg-background px-3 font-normal" /></label>
      <label className="grid gap-1.5 text-sm font-medium">Precio al contado<input name="cash_price" required inputMode="decimal" pattern="(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,2})?" onChange={(event) => { event.currentTarget.value = filterNumericInput(event.currentTarget.value, 2, 12); }} defaultValue={item?.cash_price ?? ''} className="h-10 rounded-lg border border-input bg-background px-3 font-mono font-normal" /><span className="text-xs font-normal text-muted-foreground">Solo números; punto decimal y hasta 2 decimales.</span></label>
      <label className="grid gap-1.5 text-sm font-medium">Precio de lista al crédito<input name="credit_list_price" required inputMode="decimal" pattern="(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,2})?" onChange={(event) => { event.currentTarget.value = filterNumericInput(event.currentTarget.value, 2, 12); }} defaultValue={item?.credit_list_price ?? ''} className="h-10 rounded-lg border border-input bg-background px-3 font-mono font-normal" /><span className="text-xs font-normal text-muted-foreground">Solo números; punto decimal y hasta 2 decimales. Precio financiado base; el motor aplica la condición pactada por separado.</span></label>
      <label className="grid gap-1.5 text-sm font-medium">Imagen (JPG, PNG o WebP; hasta 5 MB)<input name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.currentTarget.files?.[0] ?? null; setSelectedImage(file); if (!file) setImagePreview(item?.image_url ?? null); }} className="min-h-10 rounded-lg border border-input bg-background p-2 text-xs font-normal" /><span className="text-xs font-normal text-muted-foreground">Archivo privado del establecimiento. Formatos y peso se verifican en servidor.</span>{imagePreview && <span className="grid gap-2"><img src={imagePreview} alt="Vista previa de la imagen del artículo" className="max-h-36 max-w-36 rounded-lg border border-border bg-muted object-contain" /><span className="text-xs font-normal text-muted-foreground">Vista previa de la imagen</span></span>}</label>
      {item && <label className="grid gap-1.5 text-sm font-medium">Estado<select name="status" defaultValue={item.status} className="h-10 rounded-lg border border-input bg-background px-3 font-normal"><option value="active">Activo</option><option value="inactive">Inactivo</option></select></label>}
      <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">Descripción<textarea name="description" maxLength={2000} defaultValue={item?.description ?? ''} className="min-h-20 rounded-lg border border-input bg-background px-3 py-2 font-normal" /></label>
    </div>
    <fieldset className="flex flex-wrap gap-x-6 gap-y-2 text-sm"><legend className="mb-2 font-medium">Modalidades de venta permitidas</legend><label className="flex items-center gap-2"><input type="checkbox" name="allows_month_end" defaultChecked={item?.allows_month_end ?? false} />Fin de mes</label><label className="flex items-center gap-2"><input type="checkbox" name="allows_installments" defaultChecked={item?.allows_installments ?? false} />En cuotas</label>{item?.image_path && <label className="flex items-center gap-2"><input type="checkbox" name="remove_image" />Quitar imagen actual</label>}</fieldset>
    <p className="text-xs leading-5 text-muted-foreground">Activa al menos una modalidad de venta. Precios en moneda comercial, sin impuestos ni inventario.</p>
    <div className="flex flex-wrap items-center gap-3"><Button disabled={pending} type="submit">{pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}{item ? 'Guardar cambios' : 'Registrar en catálogo'}</Button>{message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}</div>
  </form>;
}

export function CatalogEditor({ storeId, item }: { storeId: string; item?: CatalogRecord }) {
  return <section className="rounded-2xl border border-border bg-card p-5 sm:p-7"><h2 className="mb-5 font-heading text-lg font-semibold">{item ? 'Editar artículo' : 'Nuevo producto o servicio'}</h2><ItemForm storeId={storeId} item={item} /></section>;
}

export default function CatalogManagement({ storeId, items }: { storeId: string; items: CatalogRecord[] }) {
  const [query, setQuery] = useState(''); const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const filtered = items.filter((item) => (status === 'all' || item.status === status) && item.name.toLocaleLowerCase('es-PE').includes(query.toLocaleLowerCase('es-PE')));
  return (
    <div className="grid gap-6">
      <CatalogEditor storeId={storeId} />
      <section className="grid gap-4" aria-labelledby="catalog-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="catalog-title" className="font-heading text-lg font-semibold">Catálogo</h2>
            <p className="mt-1 text-sm text-muted-foreground">{filtered.length} de {items.length} artículos</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="flex h-10 items-center gap-2 rounded-lg border border-input bg-background px-3">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Buscar catálogo</span>
              <input className="w-52 bg-transparent text-sm outline-none" placeholder="Buscar artículo" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <label className="sr-only" htmlFor="catalog-status-filter">Filtrar por estado</label>
            <select id="catalog-status-filter" className="h-10 rounded-lg border border-input bg-background px-3 text-sm" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
              <option value="all">Todos</option>
              <option value="active">Activos</option>
              <option value="inactive">Inactivos</option>
            </select>
          </div>
        </div>
        {filtered.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {filtered.map((item) => (
              <article key={item.id} className="overflow-hidden rounded-2xl border border-border bg-card">
                <div className="grid aspect-[4/3] place-items-center overflow-hidden bg-muted p-3">
                  {item.image_url ? (
                    <img src={item.image_url} alt="" className="block max-h-full max-w-full object-contain" loading="lazy" decoding="async" />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-sm text-muted-foreground">Sin imagen</div>
                  )}
                </div>
                <div className="grid gap-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-semibold">{item.name}</h3>
                    <span className="rounded-full bg-muted px-2 py-1 text-xs">{item.item_type === 'product' ? 'Producto' : 'Servicio'}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{item.brand ?? 'Sin marca'} · {item.status === 'active' ? 'Activo' : 'Inactivo'}</p>
                  <p className="font-mono text-sm">Contado S/ {item.cash_price} <span className="text-muted-foreground">· Crédito S/ {item.credit_list_price}</span></p>
                  <p className="text-xs text-muted-foreground">{[item.allows_month_end && 'Fin de mes', item.allows_installments && 'Cuotas'].filter(Boolean).join(' · ')}</p>
                  <a className="mt-1 text-sm font-medium text-primary underline-offset-4 hover:underline" href={`/app/store/catalog/${item.id}?store=${encodeURIComponent(storeId)}`}>Ver y editar</a>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
            <p className="font-medium">{query ? 'No hay coincidencias' : 'Catálogo vacío'}</p>
            <p className="mt-1 text-sm text-muted-foreground">{query ? 'Prueba con otro nombre.' : 'Registra el primer producto o servicio.'}</p>
          </div>
        )}
      </section>
    </div>
  );
}
