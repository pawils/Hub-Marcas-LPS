'use client'

import { LoaderCircle, Trash2 } from 'lucide-react'
import { startTransition, useActionState, useState, type FormEvent } from 'react'
import { eliminarInscripcion, registrarPagoInscripcion, type TallerState } from '@/lib/talleres/actions'

const initial: TallerState = {}

function enviar(action: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(() => action(fd))
  }
}

/** Monto pagado acumulado; el estado (pendiente/adelanto/pagado) lo calcula el servidor. */
export function PagoInscripcion({ id, pagado, precio }: { id: number; pagado: number; precio: number }) {
  const [state, action, pending] = useActionState(registrarPagoInscripcion, initial)
  const [monto, setMonto] = useState(pagado.toFixed(2))
  const cambio = Number(monto) !== pagado
  return (
    <form onSubmit={enviar(action)} className="flex flex-wrap items-center gap-1.5">
      <input type="hidden" name="id" value={id} />
      <label className="sr-only" htmlFor={`monto-${id}`}>
        Monto pagado
      </label>
      <input
        id={`monto-${id}`}
        name="monto"
        type="number"
        min="0"
        max={precio}
        step="0.01"
        inputMode="decimal"
        value={monto}
        onChange={(e) => setMonto(e.target.value)}
        className="h-8 w-24 rounded border border-outline-variant bg-surface-lowest px-2 text-right text-body-sm tabular-nums text-on-surface focus:border-primary"
      />
      {pagado < precio ? (
        <button type="button" onClick={() => setMonto(precio.toFixed(2))} className="h-8 rounded px-2 text-label-md text-primary hover:bg-surface-low">
          Total
        </button>
      ) : null}
      <button type="submit" disabled={pending || !cambio} className="inline-flex h-8 items-center gap-1 rounded bg-primary px-2.5 text-label-md text-on-primary disabled:opacity-40">
        {pending ? <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" /> : null}
        Guardar
      </button>
      {state.message && !state.ok ? (
        <span role="status" className="basis-full text-body-sm text-error">
          {state.message}
        </span>
      ) : null}
    </form>
  )
}

/** Eliminación en dos pasos (registros duplicados o de prueba). */
export function EliminarInscripcion({ id, nombre }: { id: number; nombre: string }) {
  const [state, action, pending] = useActionState(eliminarInscripcion, initial)
  const [confirmar, setConfirmar] = useState(false)
  if (!confirmar)
    return (
      <button type="button" onClick={() => setConfirmar(true)} aria-label={`Eliminar inscripción de ${nombre}`} className="rounded p-1.5 text-on-surface-variant hover:bg-error-container hover:text-on-error-container">
        <Trash2 aria-hidden="true" className="size-4" />
      </button>
    )
  return (
    <form onSubmit={enviar(action)} className="flex items-center gap-1.5">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="confirmar" value="si" />
      <button type="submit" disabled={pending} className="h-8 rounded bg-error px-2.5 text-label-md text-on-error disabled:opacity-60">
        {pending ? 'Eliminando…' : 'Eliminar'}
      </button>
      <button type="button" onClick={() => setConfirmar(false)} className="h-8 rounded px-2 text-label-md text-on-surface-variant hover:bg-surface-low">
        Cancelar
      </button>
      {state.message && !state.ok ? <span className="text-body-sm text-error">{state.message}</span> : null}
    </form>
  )
}
