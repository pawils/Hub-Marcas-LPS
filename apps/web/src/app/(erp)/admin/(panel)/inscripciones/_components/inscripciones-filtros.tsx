'use client'

import { LoaderCircle, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { inscripcionesQuery, type FiltrosInscripcionesUrl } from '@/lib/talleres/filters'

const selectCls = 'h-9 max-w-72 rounded border border-outline-variant bg-surface-lowest px-2 text-body-sm text-on-surface focus:border-primary'

export function InscripcionesFiltros({ filtros, talleres }: { filtros: FiltrosInscripcionesUrl; talleres: { id: number; etiqueta: string }[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [q, setQ] = useState(filtros.q)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const navegar = (cambios: Partial<FiltrosInscripcionesUrl>) =>
    startTransition(() => router.replace(`/admin/inscripciones${inscripcionesQuery({ ...filtros, page: 1, ...cambios })}`, { scroll: false }))
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-outline-variant bg-surface-lowest p-3">
      <label className="relative min-w-56 flex-1">
        <span className="sr-only">Buscar inscripciones</span>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-on-surface-variant" />
        <input
          type="search"
          value={q}
          maxLength={80}
          placeholder="Nombre, WhatsApp, acompañante o taller"
          onChange={(e) => {
            const v = e.target.value
            setQ(v)
            if (timer.current) clearTimeout(timer.current)
            timer.current = setTimeout(() => navegar({ q: v.trim() }), 350)
          }}
          className="h-9 w-full rounded border border-outline-variant bg-surface-lowest pr-3 pl-9 text-body-md text-on-surface focus:border-primary"
        />
      </label>
      <select aria-label="Taller" className={selectCls} value={filtros.taller ?? ''} onChange={(e) => navegar({ taller: e.target.value ? Number(e.target.value) : undefined })}>
        <option value="">Todos los talleres</option>
        {talleres.map((t) => (
          <option key={t.id} value={t.id}>
            {t.etiqueta}
          </option>
        ))}
      </select>
      <select aria-label="Pago" className={selectCls} value={filtros.pago ?? ''} onChange={(e) => navegar({ pago: (e.target.value || undefined) as FiltrosInscripcionesUrl['pago'] })}>
        <option value="">Cualquier pago</option>
        <option value="pendiente">Pendiente</option>
        <option value="parcial">Adelanto</option>
        <option value="completo">Pagado</option>
      </select>
      {pending ? <LoaderCircle aria-label="Actualizando" className="size-4 animate-spin text-primary" /> : null}
    </div>
  )
}
