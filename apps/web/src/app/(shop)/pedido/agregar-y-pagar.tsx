'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { agregar, leerCarrito, type ProductoParaCarrito } from '@/lib/tienda/carrito'

/** Agrega la pieza (si aún no está en el carrito) y pasa al checkout. */
export function AgregarYPagar({ producto, destino }: { producto: ProductoParaCarrito; destino: string }) {
  const router = useRouter()
  const hecho = useRef(false)
  useEffect(() => {
    if (hecho.current) return
    hecho.current = true
    if (!leerCarrito().some((i) => i.slug === producto.slug)) agregar(producto)
    router.replace(destino)
  }, [producto, destino, router])
  return (
    <p className="text-brand-muted" role="status">
      Agregamos <strong className="text-brand-ink">{producto.nombre}</strong> a tu carrito.{' '}
      <Link href={destino} className="text-brand-terracota underline">
        Ir a pagar
      </Link>
    </p>
  )
}
