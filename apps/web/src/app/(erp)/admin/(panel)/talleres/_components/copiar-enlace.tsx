'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

export function CopiarEnlace({ url, compacto = false }: { url: string; compacto?: boolean }) {
  const [copiado, setCopiado] = useState(false)
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setCopiado(false)
    }
  }
  return (
    <button
      type="button"
      onClick={copiar}
      title={url}
      className="inline-flex h-8 items-center gap-1.5 rounded border border-outline-variant px-2.5 text-label-md text-primary hover:bg-surface-low"
    >
      {copiado ? <Check aria-hidden="true" className="size-3.5 text-success" /> : <Copy aria-hidden="true" className="size-3.5" />}
      {copiado ? 'Copiado' : compacto ? 'Enlace' : 'Copiar enlace de inscripción'}
      <span className="sr-only">: {url}</span>
    </button>
  )
}
