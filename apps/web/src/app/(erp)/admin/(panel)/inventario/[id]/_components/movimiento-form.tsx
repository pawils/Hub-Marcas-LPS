'use client'

import { LoaderCircle } from 'lucide-react'
import { startTransition, useActionState, useState, type FormEvent } from 'react'
import { registrarMovimiento } from '@/lib/inventario/actions'
import type { ActionState } from '@/lib/pedidos/actions'

type Tipo = 'entrada_mercaderia' | 'recepcion_artesano' | 'conteo_fisico' | 'ajuste_merma'

const TIPOS: { value: Tipo; label: string; ayuda: string }[] = [
  { value: 'entrada_mercaderia', label: 'Entrada de mercadería', ayuda: 'Suma unidades al stock.' },
  { value: 'recepcion_artesano', label: 'Recepción de artesano', ayuda: 'Suma unidades producidas por un artesano.' },
  { value: 'conteo_fisico', label: 'Conteo físico', ayuda: 'Reemplaza el stock por lo contado en almacén.' },
  { value: 'ajuste_merma', label: 'Merma / ajuste', ayuda: 'Resta unidades rotas, perdidas o de muestra.' },
]

const inputCls = 'h-9 w-full rounded border border-outline-variant bg-surface-lowest px-2 text-body-md text-on-surface focus:border-primary'
const labelCls = 'flex flex-col gap-1 text-label-md text-on-surface'
const initial: ActionState = {}

export function MovimientoForm({ productoId, stock }: { productoId: number; stock: number }) {
  const [state, action, pending] = useActionState(registrarMovimiento, initial)
  const [tipo, setTipo] = useState<Tipo>('entrada_mercaderia')
  const [cantidad, setCantidad] = useState('')
  const info = TIPOS.find((t) => t.value === tipo)!
  const n = Number.parseInt(cantidad, 10)
  const resultado = Number.isNaN(n)
    ? null
    : tipo === 'conteo_fisico'
      ? Math.max(0, n)
      : tipo === 'ajuste_merma'
        ? Math.max(0, stock - Math.abs(n))
        : stock + Math.max(0, n)

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(() => action(fd))
  }

  return (
    <section className="rounded-md border border-outline-variant bg-surface-lowest p-4">
      <h2 className="mb-3 font-display text-title-sm text-on-surface">Registrar movimiento</h2>
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <input type="hidden" name="producto_id" value={productoId} />
        <label className={labelCls}>
          Tipo
          <select name="tipo_movimiento" value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)} className={inputCls}>
            {TIPOS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <p className="text-body-sm text-on-surface-variant">{info.ayuda}</p>
        <div className="grid grid-cols-2 gap-3">
          <label className={labelCls}>
            {tipo === 'conteo_fisico' ? 'Unidades contadas' : 'Cantidad'}
            <input name="cantidad" type="number" inputMode="numeric" min="0" max="100000" step="1" required value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={`${inputCls} tabular-nums`} />
          </label>
          <label className={labelCls}>
            Costo unitario (S/)
            <input name="costo_unitario" type="number" inputMode="decimal" min="0" step="0.01" placeholder="Opcional" className={`${inputCls} tabular-nums`} />
          </label>
        </div>
        <label className={labelCls}>
          Motivo / referencia {tipo === 'ajuste_merma' || tipo === 'conteo_fisico' ? '(obligatorio)' : '(opcional)'}
          <input name="motivo" maxLength={150} placeholder="Ej.: guía de remisión, taza rota en embalaje…" className={inputCls} />
        </label>
        {resultado !== null ? (
          <p className="rounded bg-surface-low p-2 text-body-sm text-on-surface tabular-nums">
            Stock: {stock} → <strong>{resultado}</strong>
          </p>
        ) : null}
        <button type="submit" disabled={pending} className="inline-flex h-9 items-center justify-center gap-2 rounded bg-primary px-3 text-label-lg text-on-primary hover:bg-primary-container disabled:opacity-60">
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
          Registrar en kardex
        </button>
        {state.message ? (
          <p role="status" className={`text-body-sm ${state.ok ? 'text-success' : 'text-error'}`}>
            {state.message}
          </p>
        ) : null}
      </form>
    </section>
  )
}
