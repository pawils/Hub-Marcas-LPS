'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

const ANCLAS: Record<string, string> = { '#talleres': '/talleres#proximos', '#cumpleanos': '/talleres#cumpleanos' }

/** La home antigua tenía secciones `#talleres` y `#cumpleanos`: el hash no llega al servidor, se redirige aquí. */
export function AnclasAntiguas() {
  const router = useRouter()
  useEffect(() => {
    const destino = ANCLAS[window.location.hash]
    if (destino) router.replace(destino)
  }, [router])
  return null
}
