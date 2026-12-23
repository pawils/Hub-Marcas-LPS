'use client'

import { LoaderCircle, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { ESTADO_STOCK_INFO, type EstadoStock } from '@/lib/inventario/domain'
import { inventarioQuery, type FiltrosInventarioUrl } from '@/lib/inventario/filters'

const selectCls = 'h-9 rounded border border-outline-variant bg-surface-lowest px-2 text-body-sm text-on-surface focus:border-primary'
const ESTADOS: EstadoStock[] = ['ok', 'bajo', 'agotado', 'preventa', 'inactivo']

/** Filtros del inventario sincronizados con la URL. */
export function InventarioFiltros({ filtros, lineas }: { filtros: FiltrosInventarioUrl; lineas: string[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [q, setQ] = useState(filtros.q)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const navegar = (cambios: Partial<FiltrosInventarioUrl>) => {
    const next = { ...filtros, page: 1, ...cambios }
    startTransition(() => router.replace(`/admin/inventario${inventarioQuery(next)}`, { scroll: false }))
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
          placeholder="Nombre, SKU, EAN o colección"
          onChange={(e) => {
            const v = e.target.value
            setQ(v)
            if (timer.current) clearTimeout(timer.current)
            timer.current = setTimeout(() => navegar({ q: v.trim() }), 350)
          }}
          className="h-9 w-full rounded border border-outline-variant bg-surface-lowest pr-3 pl-9 text-body-md text-on-surface focus:border-primary"
        />
      </label>
      <select aria-label="Estado de stock" className={selectCls} value={filtros.estado ?? ''} onChange={(e) => navegar({ estado: (e.target.value || undefined) as EstadoStock | undefined, inactivos: e.target.value === 'inactivo' || filtros.inactivos })}>
        <option value="">Todo estado</option>
        {ESTADOS.map((e) => (
          <option key={e} value={e}>
            {ESTADO_STOCK_INFO[e].label}
          </option>
        ))}
      </select>
      <select aria-label="Línea" className={selectCls} value={filtros.linea ?? ''} onChange={(e) => navegar({ linea: e.target.value || undefined })}>
        <option value="">Todas las líneas</option>
        {lineas.map((l) => (
          <option key={l} value={l}>
            {l}
          </option>
        ))}
      </select>
      <select aria-label="Orden" className={selectCls} value={filtros.orden} onChange={(e) => navegar({ orden: e.target.value as FiltrosInventarioUrl['orden'] })}>
        <option value="nombre">Nombre A–Z</option>
        <option value="stock">Menor stock</option>
        <option value="valor">Mayor valor</option>
      </select>
      <label className="flex h-9 items-center gap-2 rounded border border-outline-variant px-3 text-body-sm text-on-surface">
        <input type="checkbox" checked={filtros.inactivos} onChange={(e) => navegar({ inactivos: e.target.checked })} className="size-4 accent-primary" />
        Incluir inactivos
      </label>
      {pending ? <LoaderCircle aria-label="Actualizando" className="size-4 animate-spin text-primary" /> : null}
    </div>
  )
}
