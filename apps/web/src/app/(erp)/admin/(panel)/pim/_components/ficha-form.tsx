'use client'

import { LoaderCircle } from 'lucide-react'
import { startTransition, useActionState, useState, type FormEvent } from 'react'
import { crearProducto, guardarFicha, type FichaState } from '@/lib/pim/actions'
import type { FichaValores } from '@/lib/pim/domain'
import type { FichaData } from '@/lib/pim/schema'

const inputCls =
  'w-full rounded border border-outline-variant bg-surface-lowest px-2 text-body-md text-on-surface focus:border-primary aria-invalid:border-error'
const initial: FichaState = {}

function Seccion({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-md border border-outline-variant bg-surface-lowest p-4">
      <legend className="px-1 font-display text-title-sm text-on-surface">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

export function FichaForm({
  id,
  valores,
  sugerencias,
}: {
  /** Sin id: modo alta. */
  id?: number
  valores: FichaValores
  sugerencias: { lineas: string[]; colecciones: string[] }
}) {
  const [state, action, pending] = useActionState(id ? guardarFicha : crearProducto, initial)
  const [preventa, setPreventa] = useState(valores.vender_sin_stock)
  // Tras guardar llegan los valores normalizados del servidor: los campos se
  // reinician (remontando solo los campos, no el formulario, para conservar el aviso).
  const version = JSON.stringify(valores)
  const [versionVista, setVersionVista] = useState(version)
  if (versionVista !== version) {
    setVersionVista(version)
    setPreventa(valores.vender_sin_stock)
  }
  const err = (k: keyof FichaData) => state.errors?.[k]

  const campo = (k: keyof FichaValores & keyof FichaData, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, full = false) => (
    <label className={`flex flex-col gap-1 text-label-md text-on-surface ${full ? 'sm:col-span-2' : ''}`}>
      {label}
      <input
        name={k}
        defaultValue={valores[k] as string}
        aria-invalid={Boolean(err(k)) || undefined}
        aria-describedby={err(k) ? `${k}-error` : undefined}
        className={`h-9 ${inputCls}`}
        {...props}
      />
      {err(k) ? (
        <span id={`${k}-error`} className="text-body-sm text-error">
          {err(k)}
        </span>
      ) : null}
    </label>
  )

  const area = (k: 'descripcion' | 'caracteristicas', label: string, max: number, hint?: string) => (
    <label className="flex flex-col gap-1 text-label-md text-on-surface sm:col-span-2">
      {label}
      <textarea name={k} defaultValue={valores[k]} rows={k === 'descripcion' ? 5 : 3} maxLength={max} aria-invalid={Boolean(err(k)) || undefined} className={`py-2 ${inputCls}`} />
      {err(k) ? <span className="text-body-sm text-error">{err(k)}</span> : hint ? <span className="text-body-sm text-on-surface-variant">{hint}</span> : null}
    </label>
  )

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    // Sin reinicio automático: si hay errores, el usuario no pierde lo escrito.
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(() => action(fd))
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {id ? <input type="hidden" name="id" value={id} /> : null}
      {id ? <input type="hidden" name="preventa_actual" value={String(valores.vender_sin_stock)} /> : null}
      <datalist id="lineas">
        {sugerencias.lineas.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
      <datalist id="colecciones">
        {sugerencias.colecciones.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <div key={version} className="flex flex-col gap-4">
      <Seccion title="Información comercial">
        {campo('nombre', 'Nombre', { required: true, maxLength: 120 }, true)}
        {area('descripcion', 'Descripción', 4000, 'Texto que ve el cliente en la tienda. Mínimo recomendado: 60 caracteres.')}
      </Seccion>

      <Seccion title="Precios y costos">
        {campo('precio', 'Precio regular (S/)', { type: 'number', min: '0.01', step: '0.01', inputMode: 'decimal', required: true })}
        {campo('precio_oferta', 'Precio de oferta (S/)', { type: 'number', min: '0', step: '0.01', inputMode: 'decimal', placeholder: 'Sin oferta' })}
        {campo('etiqueta_promo', 'Etiqueta promocional', { maxLength: 40, placeholder: 'Ej.: -15% Navidad' })}
        {campo('costo_artesano', 'Costo de producción (S/)', { type: 'number', min: '0', step: '0.01', inputMode: 'decimal', placeholder: 'Necesario para márgenes' })}
      </Seccion>

      <Seccion title="Clasificación">
        {campo('linea', 'Línea', { list: 'lineas', maxLength: 80 })}
        {campo('sublinea', 'Sublínea', { maxLength: 80 })}
        {campo('coleccion', 'Colección', { list: 'colecciones', maxLength: 80 })}
        {campo('tipo_producto', 'Tipo de producto', { maxLength: 60, placeholder: 'Taza, plato, maceta…' })}
      </Seccion>

      <Seccion title="Ficha técnica">
        {campo('modelo', 'Modelo', { maxLength: 80 })}
        {campo('color', 'Color', { maxLength: 60 })}
        {campo('tamano_dimensiones', 'Medidas / capacidad', { maxLength: 120, placeholder: 'Ej.: 10 cm alto · 350 ml' }, true)}
        {area('caracteristicas', 'Características', 2000, 'Material, acabado, cuidados (apto microondas, lavado a mano…).')}
      </Seccion>

      <Seccion title="Disponibilidad">
        {campo('stock_minimo', 'Stock mínimo (alerta)', { type: 'number', min: '0', step: '1', inputMode: 'numeric' })}
        <div className="flex flex-col gap-2 text-body-md text-on-surface">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="vender_sin_stock" defaultChecked={valores.vender_sin_stock} onChange={(e) => setPreventa(e.target.checked)} className="size-4 accent-primary" />
            Venta sin stock (preventa)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="activo" defaultChecked={valores.activo} className="size-4 accent-primary" />
            Publicado en la tienda
          </label>
        </div>
        {preventa ? campo('fecha_entrega_estimada', 'Fecha estimada de entrega (preventa)', { type: 'date' }) : null}
        <p className="text-body-sm text-on-surface-variant sm:col-span-2">El stock se modifica en Inventario (entradas, conteos y mermas), para que todo quede en el kardex.</p>
      </Seccion>
      </div>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-outline-variant bg-background/95 py-3 backdrop-blur">
        <button type="submit" disabled={pending} className="inline-flex h-10 items-center gap-2 rounded bg-primary px-4 text-label-lg text-on-primary hover:bg-primary-container disabled:opacity-60">
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
          {id ? 'Guardar ficha' : 'Crear producto'}
        </button>
        {state.message ? (
          <p role="status" className={`text-body-sm ${state.ok ? 'text-success' : 'text-error'}`}>
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  )
}
