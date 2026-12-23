'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { iniciarAnalitica, medir, type ItemMedido } from '@/lib/tienda/analitica'
import { MARCA } from '@/lib/tienda/marca'

/** Carga el Píxel de Meta y Google Analytics; página vista en cada navegación y contacto al tocar WhatsApp. */
export function Analitica() {
  const pathname = usePathname()
  useEffect(() => {
    iniciarAnalitica()
    const alClic = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest('a[href*="wa.me/"]') : null
      if (a?.getAttribute('href')?.includes(`wa.me/${MARCA.whatsapp}`)) medir.contactoWhatsapp(window.location.pathname)
    }
    document.addEventListener('click', alClic)
    return () => document.removeEventListener('click', alClic)
  }, [])
  useEffect(() => {
    iniciarAnalitica()
    medir.pagina(pathname)
  }, [pathname])
  return null
}

/** Vista de una ficha de producto (ViewContent / view_item). */
export function VistaProducto({ slug, nombre, precioSoles }: Omit<ItemMedido, 'cantidad'>) {
  useEffect(() => {
    iniciarAnalitica()
    medir.verProducto({ slug, nombre, precioSoles, cantidad: 1 })
  }, [slug, nombre, precioSoles])
  return null
}

/** Vista de una colección o landing (ViewContent / view_item_list). */
export function VistaColeccion({ nombre }: { nombre: string }) {
  useEffect(() => {
    iniciarAnalitica()
    medir.verColeccion(nombre)
  }, [nombre])
  return null
}
