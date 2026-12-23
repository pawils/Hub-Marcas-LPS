'use client'

import { LoaderCircle, Plus, X } from 'lucide-react'
import { startTransition, useActionState, useState, type FormEvent } from 'react'
import { inscribirManual, type TallerState } from '@/lib/talleres/actions'

export interface TallerOpcion {
  id: number
  etiqueta: string
  paraNinos: boolean
}

const inputCls = 'h-9 w-full rounded border border-outline-variant bg-surface-lowest px-2 text-body-md text-on-surface focus:border-primary'
const initial: TallerState = {}

/**
 * Registro manual (Instagram, WhatsApp, llamada): mismo flujo y validaciones que el
 * formulario público. Tras guardar se limpian los campos sin perder el mensaje.
 */
export function InscripcionManualForm({ talleres, fijo }: { talleres: TallerOpcion[]; fijo?: number }) {
  const [state, action, pending] = useActionState(inscribirManual, initial)
  const [tallerId, setTallerId] = useState<number | undefined>(fijo ?? talleres[0]?.id)
  const [acompanantes, setAcompanantes] = useState<string[]>([''])
  const [limpieza, setLimpieza] = useState(0)
  const [ultimo, setUltimo] = useState(state.at)
  if (state.at !== ultimo) {
    setUltimo(state.at)
    if (state.ok) {
      setLimpieza((n) => n + 1)
      setAcompanantes([''])
    }
  }
  const taller = talleres.find((t) => t.id === tallerId)
  if (talleres.length === 0) return <p className="text-body-sm text-on-surface-variant">No hay talleres activos para inscribir.</p>

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(() => action(fd))
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      {fijo ? (
        <input type="hidden" name="taller_id" value={fijo} />
      ) : (
        <label className="flex flex-col gap-1 text-label-md text-on-surface sm:col-span-2">
          Taller
          <select name="taller_id" value={tallerId} onChange={(e) => setTallerId(Number(e.target.value))} className={inputCls}>
            {talleres.map((t) => (
              <option key={t.id} value={t.id}>
                {t.etiqueta}
              </option>
            ))}
          </select>
        </label>
      )}
      <div key={limpieza} className="contents">
        <label className="flex flex-col gap-1 text-label-md text-on-surface">
          Nombre completo
          <input name="nombre" required minLength={2} maxLength={100} autoComplete="off" className={inputCls} />
        </label>
        <div className="grid grid-cols-[5rem_1fr] gap-3">
          <label className="flex flex-col gap-1 text-label-md text-on-surface">
            Edad
            <input name="edad" type="number" min="1" max="119" required inputMode="numeric" className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-label-md text-on-surface">
            WhatsApp
            <input name="whatsapp" type="tel" required minLength={6} maxLength={20} placeholder="9XX XXX XXX" className={inputCls} />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-label-md text-on-surface">
          Canal
          <select name="origen" defaultValue="whatsapp" className={inputCls}>
            <option value="whatsapp">WhatsApp</option>
            <option value="instagram">Instagram</option>
            <option value="tiktok">TikTok</option>
            <option value="llamada">Llamada</option>
            <option value="otro">Otro</option>
          </select>
        </label>
      </div>
      {taller?.paraNinos ? (
        <fieldset className="flex flex-col gap-2 sm:col-span-2">
          <legend className="mb-1 text-label-md text-on-surface">Acompañantes (taller para niños: al menos uno)</legend>
          {acompanantes.map((a, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                name="acompanantes"
                value={a}
                maxLength={100}
                aria-label={`Acompañante ${i + 1}`}
                onChange={(e) => setAcompanantes((xs) => xs.map((x, j) => (j === i ? e.target.value : x)))}
                className={inputCls}
              />
              {acompanantes.length > 1 ? (
                <button type="button" aria-label={`Quitar acompañante ${i + 1}`} onClick={() => setAcompanantes((xs) => xs.filter((_, j) => j !== i))} className="rounded p-1.5 text-on-surface-variant hover:bg-surface-low">
                  <X aria-hidden="true" className="size-4" />
                </button>
              ) : null}
            </div>
          ))}
          {acompanantes.length < 10 ? (
            <button type="button" onClick={() => setAcompanantes((xs) => [...xs, ''])} className="inline-flex w-fit items-center gap-1 text-label-md text-primary hover:underline">
              <Plus aria-hidden="true" className="size-3.5" /> Agregar acompañante
            </button>
          ) : null}
        </fieldset>
      ) : null}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="inline-flex h-9 items-center gap-2 rounded bg-primary px-3 text-label-lg text-on-primary hover:bg-primary-container disabled:opacity-60">
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
          Inscribir
        </button>
        <p className="text-body-sm text-on-surface-variant">Queda con pago pendiente; regístralo en la lista.</p>
        {state.message ? (
          <p role="status" className={`basis-full text-body-sm ${state.ok ? 'text-success' : 'text-error'}`}>
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  )
}
