'use client'

import { LoaderCircle, Search, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { filtrosToQuery, type Filtros } from '@/lib/pedidos/filters'
import { ENTREGA_INFO, ESTADO_PAGO_INFO, ESTADO_PEDIDO_INFO } from '@/lib/pedidos/labels'
import { ESTADOS_PAGO, ESTADOS_PEDIDO, TIPOS_ENTREGA } from '@/lib/pedidos/schema'

const VISTAS = [
  { value: 'activos', label: 'Activos' },
  { value: 'archivados', label: 'Archivados' },
  { value: 'todos', label: 'Todos' },
] as const

const selectCls =
  'h-9 rounded border border-outline-variant bg-surface-lowest px-2 text-body-sm text-on-surface focus:border-primary'

/**
 * Filtros sincronizados con la URL: la URL es la única fuente de verdad, así
 * que un filtro se puede compartir o recargar sin perderse.
 */
export function FiltrosBar({ filtros }: { filtros: Filtros }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [q, setQ] = useState(filtros.q)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const navegar = (cambios: Partial<Filtros>) => {
    // Cualquier cambio de filtro vuelve a la página 1.
    const next = { ...filtros, page: 1, ...cambios }
    startTransition(() => router.replace(`/admin/pedidos${filtrosToQuery(next)}`, { scroll: false }))
  }

  const onSearch = (value: string) => {
    setQ(value)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => navegar({ q: value.trim() }), 350)
  }
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const hayFiltros = Boolean(filtros.q || filtros.estado || filtros.pago || filtros.entrega || filtros.voucher || filtros.saldo)

  return (
    <div className="mb-4 flex flex-col gap-3 rounded-md border border-outline-variant bg-surface-lowest p-3">
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Vista" className="flex rounded border border-outline-variant p-0.5">
          {VISTAS.map((v) => {
            const active = filtros.vista === v.value
            return (
              <button
                key={v.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => navegar({ vista: v.value })}
                className={`rounded px-3 py-1.5 text-label-lg transition-colors ${active ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container'}`}
              >
                {v.label}
              </button>
            )
          })}
        </div>

        <label className="relative min-w-56 flex-1">
          <span className="sr-only">Buscar pedidos</span>
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-on-surface-variant" />
          <input
            type="search"
            value={q}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Código, cliente, teléfono, producto, SKU o guía"
            maxLength={80}
            className="h-9 w-full rounded border border-outline-variant bg-surface-lowest pr-3 pl-9 text-body-md text-on-surface focus:border-primary"
          />
        </label>

        {pending ? <LoaderCircle aria-label="Actualizando" className="size-4 animate-spin text-primary" /> : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Estado del pedido" className={selectCls} value={filtros.estado ?? ''} onChange={(e) => navegar({ estado: (e.target.value || undefined) as Filtros['estado'] })}>
          <option value="">Todos los estados</option>
          {ESTADOS_PEDIDO.map((e) => (
            <option key={e} value={e}>
              {ESTADO_PEDIDO_INFO[e].paso}
            </option>
          ))}
        </select>
        <select aria-label="Estado de pago" className={selectCls} value={filtros.pago ?? ''} onChange={(e) => navegar({ pago: (e.target.value || undefined) as Filtros['pago'] })}>
          <option value="">Todos los pagos</option>
          {ESTADOS_PAGO.map((e) => (
            <option key={e} value={e}>
              {ESTADO_PAGO_INFO[e].label}
            </option>
          ))}
        </select>
        <select aria-label="Tipo de entrega" className={selectCls} value={filtros.entrega ?? ''} onChange={(e) => navegar({ entrega: (e.target.value || undefined) as Filtros['entrega'] })}>
          <option value="">Toda entrega</option>
          {TIPOS_ENTREGA.map((e) => (
            <option key={e} value={e}>
              {ENTREGA_INFO[e].label}
            </option>
          ))}
        </select>
        <select aria-label="Verificación de voucher" className={selectCls} value={filtros.voucher ?? ''} onChange={(e) => navegar({ voucher: (e.target.value || undefined) as Filtros['voucher'] })}>
          <option value="">Todo voucher</option>
          <option value="alertas">Con alertas</option>
          <option value="verificado">Verificados</option>
          <option value="pendiente">Por revisar</option>
        </select>
        <label className="flex h-9 items-center gap-2 rounded border border-outline-variant px-3 text-body-sm text-on-surface">
          <input type="checkbox" checked={filtros.saldo} onChange={(e) => navegar({ saldo: e.target.checked })} className="size-4 accent-primary" />
          Con saldo por cobrar
        </label>
        <select aria-label="Orden" className={selectCls} value={filtros.orden} onChange={(e) => navegar({ orden: e.target.value as Filtros['orden'] })}>
          <option value="recientes">Más recientes</option>
          <option value="antiguos">Más antiguos</option>
          <option value="saldo">Mayor saldo</option>
        </select>
        {hayFiltros ? (
          <button
            type="button"
            onClick={() => {
              setQ('')
              navegar({ q: '', estado: undefined, pago: undefined, entrega: undefined, voucher: undefined, saldo: false })
            }}
            className="inline-flex h-9 items-center gap-1 rounded px-2 text-label-lg text-primary hover:bg-surface-container"
          >
            <X aria-hidden="true" className="size-4" /> Limpiar filtros
          </button>
        ) : null}
      </div>
    </div>
  )
}
