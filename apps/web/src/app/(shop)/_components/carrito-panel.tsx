'use client'

import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import Link from 'next/link'
import { useRef } from 'react'
import { cambiarCantidad, quitar, totales, useCarrito } from '@/lib/tienda/carrito'
import { soles } from '@/lib/tienda/marca'

/**
 * Botón del carrito + panel lateral (<dialog> nativo: foco atrapado, Esc cierra).
 * El pago se completa en /checkout (Next), que contrasta el carrito con el catálogo.
 */
export function CarritoPanel() {
  const items = useCarrito()
  const t = totales(items)
  const dialogo = useRef<HTMLDialogElement>(null)

  return (
    <>
      <button
        type="button"
        onClick={() => dialogo.current?.showModal()}
        className="relative inline-flex h-11 items-center gap-2 rounded-full bg-brand-ink px-4 text-sm font-semibold text-brand-cream hover:bg-brand-terracota"
      >
        <ShoppingBag aria-hidden="true" className="size-4" />
        <span className="hidden sm:inline">Carrito</span>
        <span className="grid min-w-5 place-items-center rounded-full bg-brand-terracota px-1.5 text-xs tabular-nums" aria-label={`${t.piezas} piezas`}>
          {t.piezas}
        </span>
      </button>

      <dialog
        ref={dialogo}
        aria-labelledby="carrito-titulo"
        onClick={(e) => e.target === dialogo.current && dialogo.current?.close()}
        className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-md bg-brand-cream p-0 text-brand-ink backdrop:bg-brand-ink/40"
      >
        <div className="flex h-full flex-col">
          <header className="flex items-center justify-between border-b border-brand-sand px-5 py-4">
            <div>
              <h2 id="carrito-titulo" className="font-serif text-xl">
                Tu carrito
              </h2>
              <p className="text-sm text-brand-muted">{t.piezas ? `${t.piezas} ${t.piezas === 1 ? 'pieza' : 'piezas'}` : 'Aún no agregas piezas'}</p>
            </div>
            <button type="button" onClick={() => dialogo.current?.close()} aria-label="Cerrar carrito" className="grid size-10 place-items-center rounded-full hover:bg-brand-sand">
              <X aria-hidden="true" className="size-5" />
            </button>
          </header>

          <ul className="flex-1 divide-y divide-brand-sand overflow-y-auto px-5">
            {items.map((i) => (
              <li key={i.slug} className="flex gap-3 py-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- miniatura del carrito, ya en caché del catálogo */}
                <img src={i.imagen || '/imagenes/Artesanitas/logo_artesanitas.peru.jpg'} alt="" width={64} height={80} className="h-20 w-16 shrink-0 rounded-xl bg-brand-sand object-cover" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <a href={`/producto/${i.slug}`} className="font-medium leading-snug hover:text-brand-terracota">
                    {i.nombre}
                  </a>
                  <p className="text-sm text-brand-muted">
                    {soles(Math.round(i.precio * 100))}
                    {i.modalidad === 'reserva' ? ' · preventa' : ''}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="inline-flex items-center rounded-full border border-brand-beige" role="group" aria-label={`Cantidad de ${i.nombre}`}>
                      <button type="button" onClick={() => cambiarCantidad(i.slug, -1)} aria-label="Quitar una" className="grid size-8 place-items-center rounded-full hover:bg-brand-sand">
                        <Minus aria-hidden="true" className="size-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm tabular-nums">{i.cantidad}</span>
                      <button type="button" onClick={() => cambiarCantidad(i.slug, 1)} disabled={i.cantidad >= 50} aria-label="Agregar una más" className="grid size-8 place-items-center rounded-full hover:bg-brand-sand disabled:opacity-40">
                        <Plus aria-hidden="true" className="size-3.5" />
                      </button>
                    </div>
                    <button type="button" onClick={() => quitar(i.slug)} aria-label={`Quitar ${i.nombre} del carrito`} className="grid size-8 place-items-center rounded-full text-brand-muted hover:bg-brand-sand hover:text-brand-ink">
                      <Trash2 aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {items.length ? (
            <footer className="flex flex-col gap-3 border-t border-brand-sand bg-white px-5 py-4 text-sm">
              <div className="flex justify-between text-base font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{soles(t.totalCents)}</span>
              </div>
              {t.hayPreventa ? <p className="text-xs text-brand-muted">Incluye piezas en preventa: al pagar eliges abonar el 100 % o reservarlas.</p> : null}
              <p className="text-xs text-brand-muted">Recojo gratis en el taller de Trujillo; envíos con Shalom pagados en destino.</p>
              <Link
                href="/checkout"
                onClick={() => dialogo.current?.close()}
                className="inline-flex h-12 items-center justify-center rounded-full bg-brand-terracota font-semibold text-white hover:bg-brand-ink"
              >
                Ir a pagar
              </Link>
            </footer>
          ) : (
            <div className="p-5">
              <button type="button" onClick={() => dialogo.current?.close()} className="inline-flex h-11 w-full items-center justify-center rounded-full border border-brand-ink text-sm font-semibold">
                Ver el catálogo
              </button>
            </div>
          )}
        </div>
      </dialog>
    </>
  )
}
