'use client'

import { LoaderCircle } from 'lucide-react'
import { startTransition, useActionState, type FormEvent } from 'react'
import { guardarProveedor, type ReclamoState } from '@/lib/reclamaciones/actions'
import type { Proveedor } from '@/lib/reclamaciones/schema'

const inputCls = 'h-9 w-full rounded border border-outline-variant bg-surface-lowest px-2 text-body-md text-on-surface focus:border-primary'
const labelCls = 'flex flex-col gap-1 text-label-md text-on-surface'
const initial: ReclamoState = {}

export function ProveedorForm({ proveedor }: { proveedor: Proveedor }) {
  const [state, action, pending] = useActionState(guardarProveedor, initial)
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(() => action(fd))
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      <label className={`${labelCls} sm:col-span-2`}>
        Razón social
        <input name="razon_social" defaultValue={proveedor.razon_social} required maxLength={180} className={inputCls} />
      </label>
      <label className={labelCls}>
        RUC
        <input name="ruc" defaultValue={proveedor.ruc} inputMode="numeric" pattern="\d{11}" maxLength={11} className={`${inputCls} font-mono`} />
      </label>
      <label className={labelCls}>
        Código de establecimiento
        <input name="codigo_establecimiento" defaultValue={proveedor.codigo_establecimiento} maxLength={40} className={inputCls} />
      </label>
      <label className={`${labelCls} sm:col-span-2`}>
        Domicilio fiscal
        <input name="direccion_fiscal" defaultValue={proveedor.direccion_fiscal} required maxLength={240} className={inputCls} />
      </label>
      <label className={`${labelCls} sm:col-span-2`}>
        Correo para avisos de nuevos reclamos
        <input name="email_notif" type="email" defaultValue={proveedor.email_notif} maxLength={150} className={inputCls} />
      </label>
      <p className="text-body-sm text-on-surface-variant sm:col-span-2">Cada hoja guarda una copia de estos datos al registrarse: los cambios aplican solo a hojas nuevas.</p>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="inline-flex h-9 items-center gap-2 rounded bg-primary px-3 text-label-lg text-on-primary hover:bg-primary-container disabled:opacity-60">
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
          Guardar datos del proveedor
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
