'use client'

import { LoaderCircle, Send } from 'lucide-react'
import { startTransition, useActionState, useState, type FormEvent } from 'react'
import { cambiarEstadoReclamo, responderReclamo, type ReclamoState } from '@/lib/reclamaciones/actions'
import type { EstadoReclamo } from '@/lib/reclamaciones/schema'

const initial: ReclamoState = {}

function enviar(action: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    // Sin reinicio automático: si algo falla, la respuesta redactada no se pierde.
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(() => action(fd))
  }
}

function Estado({ state }: { state: ReclamoState }) {
  return state.message ? (
    <p role="status" className={`text-body-sm ${state.ok ? 'text-success' : 'text-error'}`}>
      {state.message}
    </p>
  ) : null
}

export function EstadoReclamoForm({ id, estado }: { id: number; estado: Exclude<EstadoReclamo, 'respondido'> }) {
  const [state, action, pending] = useActionState(cambiarEstadoReclamo, initial)
  const destino = estado === 'pendiente' ? 'en_proceso' : 'pendiente'
  return (
    <form onSubmit={enviar(action)} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="estado" value={destino} />
      <button type="submit" disabled={pending} className="inline-flex h-9 items-center gap-2 rounded border border-outline-variant px-3 text-label-lg text-primary hover:bg-surface-low disabled:opacity-60">
        {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
        {destino === 'en_proceso' ? 'Marcar en proceso' : 'Volver a pendiente'}
      </button>
      <Estado state={state} />
    </form>
  )
}

export function RespuestaForm({ id, email }: { id: number; email: string | null }) {
  const [state, action, pending] = useActionState(responderReclamo, initial)
  const [texto, setTexto] = useState('')
  const [confirmado, setConfirmado] = useState(false)
  const largo = texto.trim().length
  return (
    <form onSubmit={enviar(action)} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <label className="flex flex-col gap-1 text-label-md text-on-surface">
        Respuesta formal al consumidor
        <textarea
          name="respuesta"
          rows={8}
          maxLength={4000}
          required
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Describe las acciones adoptadas: qué se hará, en qué plazo y cómo se comunicará (p. ej. reposición de la pieza, devolución del importe)."
          className="rounded border border-outline-variant bg-surface-lowest px-2 py-2 text-body-md text-on-surface focus:border-primary"
        />
        <span className={`text-body-sm tabular-nums ${largo > 0 && largo < 40 ? 'text-on-warning-container' : 'text-on-surface-variant'}`}>
          {largo}/4000 · mínimo 40 caracteres
        </span>
      </label>
      <label className="flex items-start gap-2 rounded border border-warning bg-warning-container p-3 text-body-sm text-on-warning-container">
        <input type="checkbox" name="confirmar" value="si" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
        <span>
          Confirmo que esta respuesta es <strong>definitiva</strong>: quedará registrada en la hoja y se enviará {email ? <>a <strong>{email}</strong></> : 'al consumidor'}. No se puede editar ni deshacer.
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending || !confirmado || largo < 40} className="inline-flex h-10 items-center gap-2 rounded bg-primary px-4 text-label-lg text-on-primary hover:bg-primary-container disabled:opacity-50">
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Send aria-hidden="true" className="size-4" />}
          Registrar y enviar respuesta
        </button>
        <Estado state={state} />
      </div>
    </form>
  )
}
