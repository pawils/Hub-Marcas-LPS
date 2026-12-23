'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useTransition } from 'react'
import { ORDENES, type Orden } from '@/lib/tienda/domain'

export function CatalogoOrden({ valor }: { valor: Orden }) {
  const router = useRouter()
  const params = useSearchParams()
  const [pending, start] = useTransition()
  return (
    <label className="flex items-center gap-2 text-sm text-brand-muted">
      Ordenar por
      <select
        value={valor}
        aria-busy={pending}
        onChange={(e) => {
          const p = new URLSearchParams(params)
          if (e.target.value === 'recomendados') p.delete('orden')
          else p.set('orden', e.target.value)
          const q = p.toString()
          start(() => router.replace(`/${q ? `?${q}` : ''}#catalogo`, { scroll: false }))
        }}
        className="h-10 rounded-full border border-brand-beige bg-white px-3 text-brand-ink focus:border-brand-terracota focus:outline-none"
      >
        {(Object.entries(ORDENES) as [Orden, string][]).map(([k, label]) => (
          <option key={k} value={k}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}
