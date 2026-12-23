'use client'

import { LoaderCircle, Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { reclamosQuery, type FiltrosReclamosUrl } from '@/lib/reclamaciones/filters'

const selectCls = 'h-9 rounded border border-outline-variant bg-surface-lowest px-2 text-body-sm text-on-surface focus:border-primary'

export function ReclamosFiltros({ filtros }: { filtros: FiltrosReclamosUrl }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [q, setQ] = useState(filtros.q)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const navegar = (cambios: Partial<FiltrosReclamosUrl>) =>
    startTransition(() => router.replace(`/admin/reclamaciones${reclamosQuery({ ...filtros, ...cambios })}`, { scroll: false }))
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-outline-variant bg-surface-lowest p-3">
      <label className="relative min-w-56 flex-1">
        <span className="sr-only">Buscar hojas</span>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-on-surface-variant" />
        <input
          type="search"
          value={q}
          maxLength={80}
          placeholder="N.° de hoja, consumidor, documento o pedido"
          onChange={(e) => {
            const v = e.target.value
            setQ(v)
            if (timer.current) clearTimeout(timer.current)
            timer.current = setTimeout(() => navegar({ q: v.trim() }), 350)
          }}
          className="h-9 w-full rounded border border-outline-variant bg-surface-lowest pr-3 pl-9 text-body-md text-on-surface focus:border-primary"
        />
      </label>
      <select aria-label="Vista" className={selectCls} value={filtros.vista} onChange={(e) => navegar({ vista: e.target.value as FiltrosReclamosUrl['vista'] })}>
        <option value="abiertos">Abiertos</option>
        <option value="respondidos">Respondidos</option>
        <option value="todos">Todos</option>
      </select>
      <select aria-label="Tipo" className={selectCls} value={filtros.tipo ?? ''} onChange={(e) => navegar({ tipo: (e.target.value || undefined) as FiltrosReclamosUrl['tipo'] })}>
        <option value="">Reclamos y quejas</option>
        <option value="reclamo">Solo reclamos</option>
        <option value="queja">Solo quejas</option>
      </select>
      {pending ? <LoaderCircle aria-label="Actualizando" className="size-4 animate-spin text-primary" /> : null}
    </div>
  )
}
