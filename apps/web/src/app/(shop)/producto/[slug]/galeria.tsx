'use client'

import { useState } from 'react'
import { Foto } from '../../_components/foto'

export function Galeria({ imagenes, nombre }: { imagenes: string[]; nombre: string }) {
  const [actual, setActual] = useState(0)
  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-brand-sand">
        <Foto src={imagenes[actual]} alt={`${nombre}${imagenes.length > 1 ? `, foto ${actual + 1} de ${imagenes.length}` : ''}`} sizes="(min-width: 1024px) 50vw, 100vw" priority={actual === 0} />
      </div>
      {imagenes.length > 1 ? (
        <ul className="flex gap-2 overflow-x-auto" aria-label="Fotos">
          {imagenes.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setActual(i)}
                aria-label={`Ver foto ${i + 1}`}
                aria-current={i === actual ? 'true' : undefined}
                className="relative block size-20 overflow-hidden rounded-xl border-2 border-transparent aria-[current=true]:border-brand-terracota"
              >
                <Foto src={src} alt="" sizes="80px" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
