'use client'

import { LoaderCircle, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { CHEQUEOS } from '@/lib/pim/domain'
import { pimQuery, type FiltrosPimUrl } from '@/lib/pim/filters'

const selectCls = 'h-9 rounded border border-outline-variant bg-surface-lowest px-2 text-body-sm text-on-surface focus:border-primary'

/** Filtros del catálogo sincronizados con la URL. */
export function PimFiltros({ filtros, colecciones }: { filtros: FiltrosPimUrl; colecciones: string[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [q, setQ] = useState(filtros.q)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const navegar = (cambios: Partial<FiltrosPimUrl>) => {
    const next = { ...filtros, page: 1, ...cambios }
    startTransition(() => router.replace(`/admin/pim${pimQuery(next)}`, { scroll: false }))
  }
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-outline-variant bg-surface-lowest p-3">
      <label className="relative min-w-56 flex-1">
        <span className="sr-only">Buscar productos</span>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-on-surface-variant" />
        <input
          type="search"
          value={q}
          maxLength={80}
          placeholder="Nombre, SKU o colección"
          onChange={(e) => {
            const v = e.target.value
            setQ(v)
            if (timer.current) clearTimeout(timer.current)
            timer.current = setTimeout(() => navegar({ q: v.trim() }), 350)
          }}
          className="h-9 w-full rounded border border-outline-variant bg-surface-lowest pr-3 pl-9 text-body-md text-on-surface focus:border-primary"
        />
      </label>
      <select aria-label="Colección" className={selectCls} value={filtros.coleccion ?? ''} onChange={(e) => navegar({ coleccion: e.target.value || undefined })}>
        <option value="">Todas las colecciones</option>
        {colecciones.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <select aria-label="Calidad de ficha" className={selectCls} value={filtros.calidad ?? ''} onChange={(e) => navegar({ calidad: (e.target.value || undefined) as FiltrosPimUrl['calidad'] })}>
        <option value="">Toda calidad</option>
        <option value="incompletos">Fichas incompletas</option>
        {CHEQUEOS.map((c) => (
          <option key={c.id} value={c.id}>
            Falta: {c.label.toLowerCase()}
          </option>
        ))}
      </select>
      <select aria-label="Publicación" className={selectCls} value={filtros.estado} onChange={(e) => navegar({ estado: e.target.value as FiltrosPimUrl['estado'] })}>
        <option value="activos">Publicados</option>
        <option value="inactivos">Ocultos</option>
        <option value="todos">Todos</option>
      </select>
      <select aria-label="Orden" className={selectCls} value={filtros.orden} onChange={(e) => navegar({ orden: e.target.value as FiltrosPimUrl['orden'] })}>
        <option value="nombre">Nombre A–Z</option>
        <option value="completitud">Ficha menos completa</option>
        <option value="precio">Mayor precio</option>
      </select>
      {pending ? <LoaderCircle aria-label="Actualizando" className="size-4 animate-spin text-primary" /> : null}
    </div>
  )
}
