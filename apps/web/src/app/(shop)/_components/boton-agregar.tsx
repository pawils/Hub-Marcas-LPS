'use client'

import { Minus, Plus, ShoppingBag } from 'lucide-react'
import { agregar, cambiarCantidad, useCarrito, type ProductoParaCarrito } from '@/lib/tienda/carrito'

/** Agregar al carrito; si ya está, muestra el selector de cantidad. */
export function BotonAgregar({ producto, agotado, ancho = true }: { producto: ProductoParaCarrito; agotado: boolean; ancho?: boolean }) {
  const items = useCarrito()
  const enCarrito = items.find((i) => i.slug === producto.slug)
  const base = `${ancho ? 'w-full' : ''} inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors`

  if (agotado)
    return (
      <button type="button" disabled className={`${base} cursor-not-allowed bg-brand-sand text-brand-muted`}>
        Agotado
      </button>
    )
  if (enCarrito)
    return (
      <div className={`${base} justify-between bg-brand-ink p-1 text-brand-cream`} role="group" aria-label={`Cantidad de ${producto.nombre} en el carrito`}>
        <button type="button" onClick={() => cambiarCantidad(producto.slug, -1)} aria-label="Quitar una" className="grid size-9 place-items-center rounded-full hover:bg-white/15">
          <Minus aria-hidden="true" className="size-4" />
        </button>
        <span aria-live="polite" className="whitespace-nowrap tabular-nums">
          {enCarrito.cantidad}
          <span className="sr-only sm:not-sr-only"> en carrito</span>
        </span>
        <button type="button" onClick={() => agregar(producto)} disabled={enCarrito.cantidad >= 50} aria-label="Agregar una más" className="grid size-9 place-items-center rounded-full hover:bg-white/15 disabled:opacity-40">
          <Plus aria-hidden="true" className="size-4" />
        </button>
      </div>
    )
  return (
    <button type="button" onClick={() => agregar(producto)} className={`${base} bg-brand-ink text-brand-cream hover:bg-brand-terracota`}>
      <ShoppingBag aria-hidden="true" className="size-4" />
      {producto.preventa ? 'Reservar' : 'Agregar al carrito'}
    </button>
  )
}
