'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { conversion, eventoGeneral, iniciarPixel } from '@/lib/tienda/pixel'
import { MARCA } from '@/lib/tienda/marca'

/** Carga el píxel, envía PageView en cada página y Contact al tocar un enlace de WhatsApp. */
export function MetaPixel() {
  const pathname = usePathname()
  useEffect(() => {
    iniciarPixel()
    const alClic = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest('a[href*="wa.me/"]') : null
      if (a?.getAttribute('href')?.includes(`wa.me/${MARCA.whatsapp}`)) conversion('Contact')
    }
    document.addEventListener('click', alClic)
    return () => document.removeEventListener('click', alClic)
  }, [])
  useEffect(() => {
    iniciarPixel()
    eventoGeneral('PageView')
  }, [pathname])
  return null
}

/** Evento al mostrarse una vista (ViewContent de producto o colección). */
export function PixelVista({ datos, general = false }: { datos: Record<string, unknown>; general?: boolean }) {
  const clave = JSON.stringify(datos)
  useEffect(() => {
    iniciarPixel()
    const d = JSON.parse(clave) as Record<string, unknown>
    if (general) eventoGeneral('ViewContent', d)
    else conversion('ViewContent', d)
  }, [clave, general])
  return null
}
