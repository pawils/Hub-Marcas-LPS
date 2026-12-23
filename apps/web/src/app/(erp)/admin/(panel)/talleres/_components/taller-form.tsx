'use client'

import { LoaderCircle } from 'lucide-react'
import { startTransition, useActionState, type FormEvent } from 'react'
import { crearTaller, guardarTaller, type TallerState } from '@/lib/talleres/actions'
import type { TallerData } from '@/lib/talleres/schema'

export interface TallerValores {
  nombre: string
  fecha: string
  hora: string
  ubicacion: string
  precio: string
  es_para_ninos: boolean
  activo: boolean
}

const inputCls = 'h-9 w-full rounded border border-outline-variant bg-surface-lowest px-2 text-body-md text-on-surface focus:border-primary aria-invalid:border-error'
const initial: TallerState = {}

export function TallerForm({ id, valores, apilado = false }: { id?: number; valores: TallerValores; apilado?: boolean }) {
  const [state, action, pending] = useActionState(id ? guardarTaller : crearTaller, initial)
  const err = (k: keyof TallerData) => state.errors?.[k]
  const campo = (k: 'nombre' | 'fecha' | 'hora' | 'ubicacion' | 'precio', label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, full = false) => (
    <label className={`flex flex-col gap-1 text-label-md text-on-surface ${full && !apilado ? 'sm:col-span-2' : ''}`}>
      {label}
      <input name={k} defaultValue={valores[k]} aria-invalid={Boolean(err(k)) || undefined} className={inputCls} {...props} />
      {err(k) ? <span className="text-body-sm text-error">{err(k)}</span> : null}
    </label>
  )
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(() => action(fd))
  }
  return (
    <form onSubmit={onSubmit} noValidate className={`grid gap-3 rounded-md border border-outline-variant bg-surface-lowest p-4 ${apilado ? '' : 'sm:grid-cols-2'}`}>
      {id ? <input type="hidden" name="id" value={id} /> : null}
      {campo('nombre', 'Nombre del taller', { required: true, maxLength: 150, placeholder: 'Ej.: Taller Arcilla + Flores' }, true)}
      {campo('fecha', 'Fecha', { type: 'date', required: true })}
      {campo('hora', 'Horario', { maxLength: 40, placeholder: 'Ej.: 4:30 pm – 7:30 pm' })}
      {campo('ubicacion', 'Lugar', { maxLength: 200, placeholder: 'Ej.: Hotel Hilton – Av. El Golf 591' }, true)}
      {campo('precio', 'Precio por inscripción (S/)', { type: 'number', min: '0', step: '0.01', inputMode: 'decimal' })}
      <div className="flex flex-col justify-end gap-2 text-body-md text-on-surface">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="es_para_ninos" defaultChecked={valores.es_para_ninos} className="size-4 accent-primary" />
          Taller para niños (pide acompañante)
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="activo" defaultChecked={valores.activo} className="size-4 accent-primary" />
          Visible en el formulario de inscripción
        </label>
      </div>
      <div className={`flex flex-wrap items-center gap-3 ${apilado ? '' : 'sm:col-span-2'}`}>
        <button type="submit" disabled={pending} className="inline-flex h-9 items-center gap-2 rounded bg-primary px-3 text-label-lg text-on-primary hover:bg-primary-container disabled:opacity-60">
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
          {id ? 'Guardar taller' : 'Crear taller'}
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
